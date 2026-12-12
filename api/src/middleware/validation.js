const validateAudioRequest = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      error: 'Validation error',
      details: 'Audio file is required'
    });
  }

  const maxSize = 10 * 1024 * 1024; // 10MB
  if (req.file.size > maxSize) {
    return res.status(400).json({
      error: 'Validation error',
      details: 'File size exceeds 10MB limit'
    });
  }

  next();
};

module.exports = {
  validateAudioRequest
}; 