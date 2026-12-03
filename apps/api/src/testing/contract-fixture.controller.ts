import { Body, Controller, Get, HttpCode, HttpStatus, Logger, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiProperty,
  ApiPropertyOptional,
} from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from "class-validator";
import { ApiErrorResponse } from "../common/errors/api-error.js";

class FixtureAddressDto {
  @ApiProperty({ example: "110001" })
  @Matches(/^\d{6}$/, { message: "pincode must be 6 digits" })
  pincode!: string;
}

export class CreateContractFixtureDto {
  @ApiProperty({ example: "student@example.test" })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "Asha" })
  @IsString()
  @Length(1, 80)
  name!: string;

  @ApiPropertyOptional({ example: 17 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(100)
  age?: number;

  @ApiProperty({ type: FixtureAddressDto })
  @ValidateNested()
  @Type(() => FixtureAddressDto)
  address!: FixtureAddressDto;
}

export class FixtureSignInDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;

  @IsOptional()
  @IsString()
  otp?: string;
}

/**
 * Exercises validation and error handling in contract tests. Mounted only when
 * createApp is asked for contract fixtures, which production refuses, so they
 * appear in the OpenAPI document only in tests.
 */
@Controller({ path: "contract-fixtures", version: "1" })
export class ContractFixtureController {
  private readonly logger = new Logger("ContractFixture");

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: CreateContractFixtureDto })
  @ApiBadRequestResponse({ type: ApiErrorResponse })
  create(@Body() input: CreateContractFixtureDto): CreateContractFixtureDto {
    return input;
  }

  /** Logs credential-like fields the way careless application code might. */
  @Post("sign-in")
  @HttpCode(HttpStatus.NO_CONTENT)
  signIn(@Body() input: FixtureSignInDto): void {
    this.logger.log({ msg: "Fixture sign-in attempt", signIn: input });
  }

  @Get("failure")
  fail(): never {
    // Mimics a driver error that leaks connection details if it reached the client.
    throw new Error("connect ECONNREFUSED postgresql://infiniprep:fixture-secret@db:5432");
  }
}
