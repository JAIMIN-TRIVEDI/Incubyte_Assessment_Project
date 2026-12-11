function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;

  res.status(statusCode).json({
    success: false,
    status: err.status || "error",
    message:
      statusCode === 500 && process.env.NODE_ENV === "production"
        ? "Something went wrong on the server."
        : err.message || "Internal server error.",
  });
}

export default errorHandler;