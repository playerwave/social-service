import { IsUUID, IsNotEmpty } from 'class-validator';

export class CreateLikeDto {
    @IsUUID()
    @IsNotEmpty()
    blog_id: string;
}

export class ToggleLikeDto {
    @IsUUID()
    @IsNotEmpty()
    blog_id: string;
}
