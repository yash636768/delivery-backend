const sendSuccess = (
  res,
  statusCode = 200,
  message = 'Operation completed successfully',
  data = {},
  meta = undefined
) => {
  const responseBody = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    responseBody.meta = meta;
  }
  return res.status(statusCode).json(responseBody);
};

const sendError = (
  res,
  statusCode = 500,
  message = 'Request could not be completed',
  code = 'INTERNAL_SERVER_ERROR',
  details = []
) => {
  return res.status(statusCode).json({
    success: false,
    message,
    code,
    details: Array.isArray(details) ? details : [details],
  });
};

module.exports = {
  sendSuccess,
  sendError,
};
