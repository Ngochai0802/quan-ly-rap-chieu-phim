import { Controller, Get } from '@nestjs/common';
import { ConcessionsService } from './concessions.service';

@Controller('concessions')
export class ConcessionsController {
  constructor(private readonly concessionsService: ConcessionsService) {}

  @Get()
  getAllActiveConcessions() {
    return this.concessionsService.getAllActiveConcessions();
  }
}
