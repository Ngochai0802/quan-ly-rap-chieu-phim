import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenerativeAI, FunctionDeclaration, SchemaType } from '@google/generative-ai';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
const dayjs = require('dayjs');

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private genAI: GoogleGenerativeAI;
  private readonly MAX_HISTORY_LENGTH = 8; // Sliding window: giữ tối đa 8 tin nhắn gần nhất

  constructor(
    private prisma: PrismaService,
    private redisService: RedisService,
  ) {
    const apiKey = process.env.GEMINI_API_KEY || 'fake_key_for_dev';
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

  // Định nghĩa các Function Calling (Tools) cho Gemini
  private getTools() {
    return [
      {
        functionDeclarations: [
          {
            name: 'searchShowtimes',
            description: 'Tìm kiếm lịch chiếu phim. Hàm này trả về danh sách các suất chiếu và giá vé.',
            parameters: {
              type: SchemaType.OBJECT,
              properties: {
                movieName: {
                  type: SchemaType.STRING,
                  description: 'Tên phim muốn tìm (nếu có)',
                },
                dateString: {
                  type: SchemaType.STRING,
                  description: 'Ngày muốn xem (định dạng YYYY-MM-DD)',
                },
              },
            },
          },
        ],
      },
    ];
  }

  // Hàm Backend thực thi Query DB khi AI yêu cầu
  async searchShowtimes(movieName?: string, dateString?: string) {
    this.logger.log(`AI called searchShowtimes: movie=${movieName}, date=${dateString}`);
    
    // Query Guardrails: Mặc định tìm trong ngày hôm nay nếu không cung cấp ngày
    const searchDate = dateString ? dayjs(dateString).startOf('day') : dayjs().startOf('day');
    const endDate = searchDate.add(1, 'day'); // Giới hạn chỉ tìm trong 1 ngày để chống nổ DB

    const whereClause: any = {
      startTime: {
        gte: searchDate.toDate(),
        lt: endDate.toDate(),
      },
    };

    if (movieName) {
      whereClause.movie = {
        title: {
          contains: movieName,
        },
      };
    }

    // Phân trang bắt buộc (Pagination Guardrail): Giới hạn trả về Top 5 suất chiếu
    const showtimes = await this.prisma.showtime.findMany({
      where: whereClause,
      include: {
        movie: true,
        room: {
          include: {
            cinema: true,
          }
        },
      },
      take: 5, 
      orderBy: { startTime: 'asc' },
    });

    if (showtimes.length === 0) {
      return { message: 'Không tìm thấy suất chiếu nào phù hợp.' };
    }

    return showtimes.map(st => ({
      movieTitle: st.movie.title,
      cinemaName: st.room.cinema.name,
      roomName: st.room.name,
      startTime: dayjs(st.startTime).format('HH:mm DD/MM/YYYY'),
      basePrice: Number(st.basePrice),
    }));
  }

  // Lấy FAQ (Mô phỏng RAG rút gọn)
  private getFaqContext() {
    // Trong thực tế sẽ dùng Vector Search chọc DB, ở đây dùng string tĩnh giả lập dữ liệu lấy từ DB
    return `
      Quy định rạp:
      - Trẻ em dưới 13 tuổi không được xem phim 16+, 18+.
      - Không mang đồ ăn, thức uống từ bên ngoài vào rạp.
      - Giá vé sinh viên giảm 15% khi mang theo thẻ sinh viên trực tiếp tới quầy.
    `;
  }

  // Hàm xử lý luồng chat chính
  async chatWithBot(sessionToken: string, userMessage: string) {
    if (!sessionToken) {
      throw new Error('sessionToken is required');
    }

    // 1. Tìm hoặc tạo Session dưới DB
    let session = await this.prisma.aiChatSession.findUnique({
      where: { sessionToken }
    });
    if (!session) {
      session = await this.prisma.aiChatSession.create({
        data: { sessionToken }
      });
    }

    // 2. Lấy lịch sử chat (Sliding Window từ DB)
    const recentMessages = await this.prisma.aiChatMessage.findMany({
      where: { sessionId: session.id },
      take: this.MAX_HISTORY_LENGTH,
      orderBy: { createdAt: 'desc' }
    });
    recentMessages.reverse(); // Đảo ngược để xếp theo thời gian tăng dần

    let history = recentMessages.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }]
    }));

    // Fix: History bắt buộc phải bắt đầu bằng 'user' để Google AI không báo lỗi
    while (history.length > 0 && history[0].role !== 'user') {
      history.shift();
    }

    // 2. Định nghĩa System Prompt + RAG FAQ
    const systemInstruction = `Bạn là trợ lý ảo thân thiện của chuỗi rạp chiếu phim.
Hôm nay là: ${dayjs().format('DD/MM/YYYY')}.
Luôn xưng "Dạ/Em" và gọi khách là "Anh/Chị" hoặc "Bạn".
Chỉ trả lời về phim, lịch chiếu, đặt vé. Từ chối trả lời các chủ đề khác.
RẤT QUAN TRỌNG: Khi khách hỏi về lịch chiếu phim của bất kỳ ngày nào, bạn BẮT BUỘC phải dùng công cụ 'searchShowtimes' để tra cứu dưới hệ thống trước khi trả lời. Khi truyền tham số ngày cho công cụ, phải ép về định dạng YYYY-MM-DD dựa trên ngày hôm nay.
Dưới đây là một số quy định của rạp để bạn trả lời khách (RAG Context): ${this.getFaqContext()}`;

    // 3. Gọi Gemini API (Sử dụng model từ .env)
    const modelName = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
    const model = this.genAI.getGenerativeModel({
      model: modelName,
      tools: this.getTools() as any,
      systemInstruction,
    });

    const chat = model.startChat({
      history: history,
    });

    try {
      // 4. Gửi tin nhắn mới của User
      let result = await chat.sendMessage(userMessage);

      // 5. Xử lý Function Calling nếu AI muốn tìm lịch chiếu
      const functionCalls = result.response.functionCalls();
      if (functionCalls && functionCalls.length > 0) {
        const call = functionCalls[0];
        if (call.name === 'searchShowtimes') {
          const args = call.args as any;
          // Chạy DB Query
          const dbResult = await this.searchShowtimes(args.movieName, args.dateString);
          
          // Trả kết quả DB lại cho AI để nó sinh câu trả lời tự nhiên
          result = await chat.sendMessage([{
            functionResponse: {
              name: 'searchShowtimes',
              response: { result: dbResult }
            }
          }]);
        }
      }

      let aiResponseText = '';
      try {
        if (result.response.candidates && result.response.candidates.length > 0) {
           const firstCandidate = result.response.candidates[0];
           if (firstCandidate.content && firstCandidate.content.parts) {
             aiResponseText = firstCandidate.content.parts.map(p => p.text).join('');
           }
        }
        if (!aiResponseText) {
          aiResponseText = result.response.text();
        }
      } catch (e) {
        this.logger.error('Error getting text from response', e);
      }
      
      this.logger.log(`AI Response parts: ${JSON.stringify(result.response.candidates)}`);

      if (!aiResponseText) {
        aiResponseText = 'Dạ em đã tìm thấy thông tin, rạp hiện có suất chiếu nhưng hệ thống đang lỗi hiển thị. Anh chị thông cảm ạ.';
      }

      // 6. Lưu lại câu hỏi và câu trả lời vào DB
      await this.prisma.aiChatMessage.create({
        data: {
          sessionId: session.id,
          role: 'user',
          content: userMessage
        }
      });
      
      await this.prisma.aiChatMessage.create({
        data: {
          sessionId: session.id,
          role: 'model',
          content: aiResponseText
        }
      });

      return {
        reply: aiResponseText,
      };

    } catch (error) {
      this.logger.error('Gemini API Error:', error);
      return {
        reply: 'Dạ hệ thống AI đang bảo trì, xin anh chị thông cảm thử lại sau ạ.',
      };
    }
  }
}
