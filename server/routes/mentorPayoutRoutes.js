const express = require('express');
const { authenticate, requireAdmin, requireMentor } = require('../middleware/auth');
const { payoutProofUpload } = require('../middleware/uploadHeadshot');
const {
  listMentorsForPayouts,
  getMentorPayoutDetail,
  createMentorPayout,
  getMyPayouts,
} = require('../controllers/mentorPayout.controller');

const router = express.Router();

// Mentor self-service
router.get('/me', authenticate, requireMentor, getMyPayouts);

// Admin
router.get('/admin/mentors', authenticate, requireAdmin, listMentorsForPayouts);
router.get('/admin/mentors/:mentorId', authenticate, requireAdmin, getMentorPayoutDetail);
router.post(
  '/admin/mentors/:mentorId',
  authenticate,
  requireAdmin,
  ...payoutProofUpload(),
  createMentorPayout
);

module.exports = router;
