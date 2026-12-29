// Structured data for a <script> tag. "<" is escaped so text written by customers can never close the tag.
export const jsonLd = (data) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });
