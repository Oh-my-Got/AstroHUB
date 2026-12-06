import {registerHooks} from 'node:module';
if(process.env.REDIRECT_DISPOSABLE!=='1'||process.env.DATABASE_URL!=='postgresql://redirect_test@127.0.0.1:55441/redirect_regression')throw new Error('Disposable redirect fixture only');
// Only the provider boundary is mocked. Real HTTP auth, CSRF, flows, sessions and PostgreSQL run.
registerHooks({load(url,context,nextLoad){
 if(/\/backend\/src\/auth-google\.ts$/.test(url))return {format:'module',shortCircuit:true,source:`
 export const googleAvailable=()=>true;
 export async function googleAuthorization(state){return 'https://provider.example/authorize?state='+encodeURIComponent(state);}
 export async function exchangeGoogle(url){const suffix=url.searchParams.get('code')==='link'?'link':'login';return {sub:process.env.REDIRECT_TEST_TAG+'-'+suffix,email:process.env.REDIRECT_TEST_TAG+'-'+suffix+'@example.test',emailVerified:true};}
 `};
 return nextLoad(url,context);
}});
