export function validate({ body, params, query }) {
  return (req, _res, next) => {
    try {
      if (body) req.body = body.parse(req.body);
      if (params) req.params = params.parse(req.params);
      if (query) req.query = query.parse(req.query);
      next();
    } catch (error) {
      error.status = 400;
      error.code = "VALIDATION_ERROR";
      error.message = "Dados invalidos. Verifique os campos informados.";
      next(error);
    }
  };
}
