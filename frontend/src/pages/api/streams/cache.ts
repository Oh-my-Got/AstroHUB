import type {APIRoute} from 'astro';
import {proxyStreams} from '../../../lib/streams-proxy';
export const prerender=false;
export const GET:APIRoute=()=>proxyStreams('/api/streams/cache');
