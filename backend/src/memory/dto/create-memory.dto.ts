import { IsString, IsNotEmpty, IsIn } from 'class-validator';

export class CreateMemoryDto {
  @IsString()
  @IsNotEmpty({ message: 'key is required' })
  key!: string;

  @IsString()
  @IsNotEmpty({ message: 'value is required' })
  value!: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(['preference', 'feedback', 'rule'], {
    message: 'type must be one of: preference, feedback, rule',
  })
  type!: string;
}
