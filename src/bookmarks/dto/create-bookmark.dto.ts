import { IsUUID, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateBookmarkDto {
  @IsUUID()
  @IsNotEmpty()
  blog_id: string;

  @IsString()
  @IsOptional()
  collection_name?: string;

  @IsUUID()
  @IsOptional()
  collection_id?: string;
}

export class MoveBookmarkDto {
  @IsString()
  @IsOptional()
  collection_name?: string;

  @IsUUID()
  @IsOptional()
  collection_id?: string;
}
