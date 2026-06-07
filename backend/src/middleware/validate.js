export function validate({ body, params, query }) {
  return (req, _res, next) => {
    try {
      if (body) req.body = body.parse(req.body);
      if (params) req.params = params.parse(req.params);
      if (query) req.query = query.parse(req.query);
      next();
    } catch (error) {
      const issues = Array.isArray(error.issues)
        ? error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
        : [];
      const crmIssue = issues.find((issue) => issue.field === "crm");
      const validationError = new Error(crmIssue?.message || "Dados invalidos. Verifique os campos informados.");
      validationError.status = 400;
      validationError.code = crmIssue ? "INVALID_CRM" : "VALIDATION_ERROR";
      validationError.fields = issues;
      next(validationError);
    }
  };
}
