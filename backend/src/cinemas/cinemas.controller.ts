import { Controller, Get, Param, Query } from '@nestjs/common';
import { CinemasService } from './cinemas.service';

@Controller('cinemas')
export class CinemasController {
  constructor(private readonly cinemasService: CinemasService) {}

  @Get()
  findAll(@Query('city') city?: string) {
    return this.cinemasService.findAll(city);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.cinemasService.findOne(id);
  }
}
