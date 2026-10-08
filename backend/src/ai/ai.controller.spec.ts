import { AiController } from './ai.controller';

describe('AiController', () => {
  it('should be defined', () => {
    const controller = new AiController({} as any);
    expect(controller).toBeDefined();
  });
});
