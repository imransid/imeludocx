import { IsString, IsNotEmpty, IsOptional, IsObject, Matches } from 'class-validator';

export class CreateProjectDto {
  @IsString()
  @IsNotEmpty({ message: 'name is required' })
  name!: string;

  @IsString()
  @IsNotEmpty({ message: 'path is required' })
  @Matches(/^\//, { message: 'path must be an absolute path (start with /)' })
  path!: string;

  @IsOptional()
  @IsObject()
  configJson?: object;
}
