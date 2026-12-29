const settings = require('../services/settings');

const send = async (res) => res.json({ minOrderPacks: await settings.getMinOrderPacks() });

// Public: what the website needs to show.
exports.getSettings = async (req, res) => {
  try {
    await send(res.set('Cache-Control', 'public, max-age=30'));
  } catch (error) {
    console.error('Load settings error:', error.message);
    res.set('Cache-Control', 'no-store').status(500).json({ message: 'Could not load the settings.' });
  }
};

// The admin panel must never get a cached copy.
exports.getAdminSettings = async (req, res) => {
  try {
    await send(res.set('Cache-Control', 'no-store'));
  } catch (error) {
    console.error('Load settings error:', error.message);
    res.status(500).json({ message: 'Could not load the settings.' });
  }
};

exports.updateSettings = async (req, res) => {
  const { minOrderPacks } = req.body || {};
  if (!Number.isInteger(minOrderPacks) || minOrderPacks < 1 || minOrderPacks > settings.MAX_MIN_ORDER_PACKS) {
    return res.status(400).json({ message: `Minimum order must be a whole number from 1 to ${settings.MAX_MIN_ORDER_PACKS}.` });
  }
  try {
    res.json({ minOrderPacks: await settings.saveMinOrderPacks(minOrderPacks) });
  } catch (error) {
    console.error('Save settings error:', error.message);
    res.status(500).json({ message: 'Could not save the settings. Please try again.' });
  }
};
