import { ValidationError } from '../errors/index.js';


function validateRequest(requiredFields) {
  return (req, res, next) => {
    const missing = requiredFields.filter(
      (field) => req.body[field] === undefined || req.body[field] === null
    );

    if (missing.length > 0) {
      return next(
        new ValidationError(`Missing required fields: ${missing.join(', ')}`)
      );
    }

    for (const field of requiredFields) {
      const value = req.body[field];

      if (field === 'amount') {
        const num = Number(value);
        if (!Number.isInteger(num) || num <= 0) {
          return next(
            new ValidationError(`"amount" must be a positive integer, got: ${value}`)
          );
        }
        req.body.amount = num;
      }

      if (field === 'userId' || field === 'assetTypeId') {
        const num = Number(value);
        if (!Number.isInteger(num) || num <= 0) {
          return next(
            new ValidationError(`"${field}" must be a positive integer, got: ${value}`)
          );
        }
        req.body[field] = num;
      }
    }

    next();
  };
}

export default validateRequest;
