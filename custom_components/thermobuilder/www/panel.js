// Home Assistant custom administrator panel. Only mapped readings and candidate metadata cross the iframe boundary.
import {LiveData} from './live-data.module.js';
class ThermoBuilderPanel extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this._frame=null;this._hass=null;this._mapping=null;this._last='';this._entitySignature='';this._receive=this._receive.bind(this);this._fitHeight=this._fitHeight.bind(this);}
  connectedCallback(){
    if(!this._frame){this.shadowRoot.innerHTML='<style>:host{display:block;height:100vh;height:100dvh;min-height:0;overflow:hidden}iframe{display:block;border:0;width:100%;height:100%;min-height:0;background:var(--primary-background-color)}</style><iframe title="ThermoBuilder" sandbox="allow-scripts allow-same-origin allow-downloads" src="/thermobuilder-assets/index.html#ha"></iframe>';this._frame=this.shadowRoot.querySelector('iframe');}
    window.addEventListener('message',this._receive);window.addEventListener('resize',this._fitHeight);window.visualViewport?.addEventListener('resize',this._fitHeight);window.visualViewport?.addEventListener('scroll',this._fitHeight);this._fitHeight();window.requestAnimationFrame?.(()=>{if(this.isConnected)this._fitHeight();});this._timer=setInterval(()=>this._sendValues(),10000);
  }
  // HA's custom panel parent can be auto-height. Measure against the available viewport, not a percentage of an indefinite parent.
  _fitHeight(){const top=this.getBoundingClientRect?.().top??0,v=window.visualViewport,bottom=v?v.height+v.offsetTop:window.innerHeight;if(Number.isFinite(bottom)&&this.style){const h=Math.max(0,Math.floor(bottom-Math.max(0,top)));const value=h+'px';if(this.style.height!==value)this.style.height=value;}}
  disconnectedCallback(){clearInterval(this._timer);window.removeEventListener('message',this._receive);window.removeEventListener('resize',this._fitHeight);window.visualViewport?.removeEventListener('resize',this._fitHeight);window.visualViewport?.removeEventListener('scroll',this._fitHeight);this._mapping=null;this._last='';this._entitySignature='';}
  set hass(value){const wasAdmin=this._hass?.user?.is_admin===true;this._hass=value;if(wasAdmin&&value?.user?.is_admin!==true){this._mapping=null;this._last='';this._send('live',{live:{}});this._send('error',{message:'Administrator-Anmeldung erforderlich.'});}if(this._pendingReady&&value?.user){this._pendingReady=false;this._load();}this._sendValues();}
  _send(type,data){this._frame?.contentWindow?.postMessage({thermobuilder:true,type,...data},location.origin);}
  _sendEntities(){if(this._hass?.user?.is_admin!==true)return;const entities=LiveData.candidates(this._hass),sig=JSON.stringify(entities);if(sig===this._entitySignature)return;this._entitySignature=sig;this._send('entities',{entities});}
  _sendValues(){
    if(this._hass?.user?.is_admin!==true||!this._mapping)return;
    const live=LiveData.collect(this._hass,this._mapping),signature=JSON.stringify(live);
    if(signature===this._last)return;this._last=signature;this._send('live',{live});
  }
  async _load(){
    if(this._hass?.user?.is_admin!==true){this._send('error',{message:'Administrator-Anmeldung erforderlich.'});return;}
    try{const data=await this._hass.callWS({type:'thermobuilder/get_model'});this._send('model',data);this._sendEntities();}
    catch(error){this._send('error',{message:String(error.message||error)});}
  }
  async _receive(e){
    if(e.origin!==location.origin||e.source!==this._frame?.contentWindow||e.data?.thermobuilder!==true)return;
    const d=e.data;
    if(d.type==='ready'&&!this._hass?.user){this._pendingReady=true;return;}
    if(this._hass?.user?.is_admin!==true){this._send('error',{message:'Administrator-Anmeldung erforderlich.'});return;}
    try{
       if(d.type==='mapping'){if(!d.mapping||typeof d.mapping!=='object')return;this._mapping=d.mapping;this._last='';this._sendValues();this._sendEntities();return;}
       if(d.type==='ready'){this._entitySignature='';await this._load();}
       if(d.type==='save'){const data=await this._hass.callWS({type:'thermobuilder/save_model',revision:d.revision,model:d.model});this._send('saved',data);}
    }catch(error){this._send('error',{message:String(error.message||error)});}
  }
}
if(!customElements.get('thermobuilder-panel'))customElements.define('thermobuilder-panel',ThermoBuilderPanel);
