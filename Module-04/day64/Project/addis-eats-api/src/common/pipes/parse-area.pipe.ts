import { BadRequestException, Injectable } from '@nestjs/common';
import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import { AREAS } from '../../restaurants/restaurant.types';
import type { Area } from '../../restaurants/restaurant.types';

@Injectable()
export class ParseAreaPipe implements PipeTransform<
  string | undefined,
  Area | undefined
> {
  transform(
    value: string | undefined,
    metadata: ArgumentMetadata,
  ): Area | undefined {
    if (value === undefined) {
      return undefined;
    }

    const normalised =
      value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

    if (!AREAS.includes(normalised as Area)) {
      throw new BadRequestException(
        `${metadata.data} must be one of: ${AREAS.join(', ')}`,
      );
    }

    return normalised as Area;
  }
}
