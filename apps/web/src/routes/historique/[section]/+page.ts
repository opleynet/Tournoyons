import { error } from '@sveltejs/kit';
import { isHistorySection } from '$lib/services/history';

export const load = ({ params }: { params: { section: string } }) => {
  if (!isHistorySection(params.section)) error(404, 'Page introuvable');
  return { section: params.section };
};
