const { Router } = require('express');
const { getHealth, getReadiness } = require('./health.controller');

const router = Router();

router.get('/health', getHealth);
router.get('/ready', getReadiness);

module.exports = router;
