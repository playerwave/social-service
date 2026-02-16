import { IsUUID, IsNotEmpty, IsString, IsOptional, MaxLength } from 'class-validator';

export class CreateCommentDto {
    @IsUUID()
    @IsNotEmpty()
    blog_id: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(5000)
    content: string;

    @IsUUID()
    @IsOptional()
    parent_id?: string;
}
