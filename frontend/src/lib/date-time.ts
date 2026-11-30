/** Display site times consistently in Riga; retain ISO values in datetime attributes. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Riga',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value;
  return `${get('day')}-${get('month')}-${get('year')}, ${get('hour')}:${get('minute')} (Riga)`;
}

export function formatWeatherDate(value:string|null|undefined):string {
 if(!value||!Number.isFinite(Date.parse(value)))return '';
 return new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Riga',day:'numeric',month:'long',year:'numeric'}).format(new Date(value));
}
export function formatWeatherTime(value:string|null|undefined,reference?:string|null):string {
 if(!value||!Number.isFinite(Date.parse(value)))return '—';
 if(reference&&formatWeatherDate(value)!==formatWeatherDate(reference))return formatDateTime(value);
 return new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Riga',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value));
}
