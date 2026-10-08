import { AiService } from './ai.service';

describe('AiService', () => {
  it('should be defined', () => {
    const service = new AiService({} as any, {} as any);
    expect(service).toBeDefined();
  });
});
