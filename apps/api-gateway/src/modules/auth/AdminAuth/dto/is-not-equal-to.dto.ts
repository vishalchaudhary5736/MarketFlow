import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

export function IsNotEqualTo(
  property: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isNotEqualTo',
      target: object.constructor,
      propertyName,
      constraints: [property],
      options: validationOptions,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          const [relatedPropertyName] = args.constraints;

          const relatedValue = (args.object as Record<string, unknown>)[
            relatedPropertyName
          ];

          return value !== relatedValue;
        },

        defaultMessage(args: ValidationArguments) {
          return `${args.property} must be different from ${args.constraints[0]}`;
        },
      },
    });
  };
}
