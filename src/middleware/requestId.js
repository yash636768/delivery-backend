const { randomUUID } = require('crypto');

const requestId = (req, res, next) => {
  const incomingId = req.headers['x-request-id'];
  const reqId =
    typeof incomingId === 'string' && incomingId.trim() ? incomingId.trim() : randomUUID();
  req.id = reqId;
  res.setHeader('X-Request-ID', reqId);
  next();
};

module.exports = requestId;
