import { IsUUID, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateBookmarkDto {
    @IsUUID()
    @IsNotEmpty()
    blog_id: string;

    @IsString()
    @IsOptional()
    @MaxLength(100)
    collection_name?: string;
}

export class MoveBookmarkDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    collection_name: string;
}
