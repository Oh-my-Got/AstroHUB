import type {APIRoute} from 'astro';
import {proxyConditions} from '../../../lib/conditions-proxy';
export const prerender=false;
export const GET:APIRoute=()=>proxyConditions('/api/conditions/cache',true);
