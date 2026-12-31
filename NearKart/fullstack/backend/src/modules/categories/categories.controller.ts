import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { ResponseMessage } from '../../common/decorators/response-message.decorator';
import { ApiErrorResponseDto } from '../../common/dto/api-response.dto';
import { CategoryResponseDto } from './categories.dto';
import { CategoriesService } from './categories.service';

@ApiTags('Categories')
@ApiExtraModels(CategoryResponseDto)
@Public()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ResponseMessage('Categories retrieved successfully.')
  @ApiOperation({ summary: 'List active beauty & wellness categories ordered by displayOrder' })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Categories retrieved successfully.' },
        status: { type: 'number', example: 200 },
        data: { type: 'array', items: { $ref: getSchemaPath(CategoryResponseDto) } },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  async list(): Promise<CategoryResponseDto[]> {
    return this.categoriesService.listActiveCategories();
  }

  @Get(':slug')
  @ResponseMessage('Category retrieved successfully.')
  @ApiOperation({ summary: 'Retrieve a single active category by slug' })
  @ApiOkResponse({
    schema: {
      properties: {
        success: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Category retrieved successfully.' },
        status: { type: 'number', example: 200 },
        data: { $ref: getSchemaPath(CategoryResponseDto) },
        timestamp: { type: 'string', example: '2026-12-31T10:00:00.000Z' },
      },
    },
  })
  @ApiNotFoundResponse({ type: ApiErrorResponseDto })
  async getBySlug(@Param('slug') slug: string): Promise<CategoryResponseDto> {
    return this.categoriesService.getActiveCategoryBySlug(slug);
  }
}
