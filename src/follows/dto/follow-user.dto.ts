import { IsUUID, IsNotEmpty } from 'class-validator';

export class FollowUserDto {
    @IsUUID()
    @IsNotEmpty()
    user_id: string; // User to follow
}
