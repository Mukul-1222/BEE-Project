const express = require('express');
const authenticate = require('../middleware/authMiddleware');
const { getState, putState, deleteState } = require('../controllers/stateController');
const router = express.Router();
router.use(authenticate);
router.get('/', getState);
router.put('/:key', putState);
router.delete('/:key', deleteState);
module.exports = router;
