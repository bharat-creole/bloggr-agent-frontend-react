export const getTime = () => {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';

  // Convert hours from 24-hour format to 12-hour format
  const formattedHours = hours % 12 || 12;

  // Create a string in "hh:mm AM/PM" format
  const timeString = `${formattedHours}:${String(minutes).padStart(
    2,
    '0'
  )} ${ampm}`;
  return timeString;
};
