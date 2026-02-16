import { IsUUID, IsNotEmpty, IsEnum, IsOptional, IsNumber, Min, Max, IsObject } from 'class-validator';
import { InteractionType } from '../entities/interaction.entity';

export class CreateInteractionDto {
    @IsUUID()
    @IsNotEmpty()
    blog_id: string;

    @IsEnum(InteractionType)
    @IsNotEmpty()
    interaction_type: InteractionType;

    @IsNumber()
    @IsOptional()
    @Min(0)
    duration_seconds?: number;

    @IsNumber()
    @IsOptional()
    @Min(0)
    @Max(100)
    scroll_depth?: number;

    @IsObject()
    @IsOptional()
    metadata?: Record<string, any>;
}

export class TrackReadDto {
    @IsUUID()
    @IsNotEmpty()
    blog_id: string;

    @IsNumber()
    @Min(0)
    duration_seconds: number;

    @IsNumber()
    @Min(0)
    @Max(100)
    scroll_depth: number;
}

export class TrackViewDto {
    @IsUUID()
    @IsNotEmpty()
    blog_id: string;

    @IsObject()
    @IsOptional()
    metadata?: Record<string, any>;
}
