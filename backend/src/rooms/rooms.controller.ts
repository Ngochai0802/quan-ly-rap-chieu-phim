import { Controller, Get, Param, NotFoundException } from '@nestjs/common';
import { RoomsService } from './rooms.service';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @Get(':roomId/seat-layout')
  async getSeatLayout(@Param('roomId') roomId: string) {
    const layout = await this.roomsService.getSeatLayout(roomId);
    if (!layout) throw new NotFoundException('Room not found');
    return layout;
  }
}
