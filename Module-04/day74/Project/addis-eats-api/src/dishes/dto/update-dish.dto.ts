import { IsInt, IsOptional, Length, Min } from 'class-validator';

export class UpdateDishDto {
  @IsOptional()
  @Length(2, 80)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  priceSantim?: number;
}
