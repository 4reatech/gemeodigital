export function createParameterOptimizer({ method = "priors_only", version = "parameter-optimizer-v0.1.0" } = {}) {
  return {
    method,
    version,
    supported_future_methods: ["maximum_likelihood", "bayesian_optimization", "particle_filter", "mcmc", "variational_bayes"],
    optimize({ parameters, priors = {} }) {
      const optimized = { ...parameters };
      const audit = [];
      for (const [key, prior] of Object.entries(priors)) {
        if (!optimized[key] || optimized[key].value != null) continue;
        optimized[key] = {
          ...optimized[key],
          value: prior.value,
          estimated: true,
          confidence: Math.min(optimized[key].confidence || 45, prior.confidence || 45),
          method: `prior:${method}`,
          optimizer_version: version
        };
        audit.push({ parameter: key, action: "filled_from_prior", confidence: optimized[key].confidence });
      }
      return { parameters: optimized, audit, method, version };
    }
  };
}
