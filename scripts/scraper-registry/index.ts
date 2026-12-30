import {archiveExtractors} from './archive';
import {recurringExtractors} from './recurring';
import type {ExtractorContext,Extractors} from './types';
// Which sources run on schedule is decided only by recurring-sources.ts.
export function createExtractors(context:ExtractorContext):Extractors{
  return {...archiveExtractors(context),...recurringExtractors(context)};
}
