// The return policy as the assistant and the order email state it.
// Same rules as the website's frontend/src/data/returns.js. Keep both in step.
const REPORT_HOURS = 24;
const RETURN_POLICY = `Makhana is a food item, so we do not accept returns, and an order cannot be cancelled once it is placed. If a pack arrives damaged, wrong or past its best before date, contact us within ${REPORT_HOURS} hours of delivery with a photo and we will replace it free.`;
module.exports = { REPORT_HOURS, RETURN_POLICY };
