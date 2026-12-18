import { Module } from '@nestjs/common';
import { SharedModule } from './modules/Shared/shared.module';
import { CategoryModule } from './modules/Category/category.module';

@Module({
  imports: [SharedModule, CategoryModule],
})
export class CatalogServiceModule {}
