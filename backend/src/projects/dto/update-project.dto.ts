import { IsString, IsOptional, IsObject, Matches } from 'class-validator';

export class UpdateProjectDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\//, { message: 'path must be an absolute path (start with /)' })
  path?: string;

  @IsOptional()
  @IsObject()
  configJson?: object;
}
