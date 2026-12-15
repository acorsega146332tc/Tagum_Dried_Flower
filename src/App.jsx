import React, { useEffect, useMemo, useRef, useState } from 'react';
import logo from './assets/logo.png';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { Upload as UploadIcon } from 'lucide-react';
import { Flower2, Sun, Moon, Menu, X, ShoppingBag, UserRound, LogOut, LayoutDashboard, Package, ClipboardList, SlidersHorizontal, MessageCircle, Bell, Search, Plus, Minus, Trash2, Check, XCircle, Leaf, ArrowRight, Heart, Settings, RefreshCw, Eye, EyeOff, ChevronLeft, ChevronRight } from 'lucide-react';
// import { Flower2, ArrowRight, Sun, Moon } from 'lucide-react'; // keep your other existing icons too


const money = n => new Intl.NumberFormat('en-PH',{style:'currency',currency:'PHP',maximumFractionDigits:2}).format(Number(n||0));
// Official bouquet occasions (Funeral removed). Wedding stays because wedding
// bouquets have their own customize-order flow.
const occasions = ['All bouquets','All Souls / Saints Day','Teachers Day','Valentines','Graduation',"Mother's Day","Father's Day",'Christmas','Business Grand Openings','Wedding'];
const productCategories = occasions.slice(1);

// Product name = "Flower Color - Size", built from two dropdowns in the admin form.
const FLOWER_COLORS = ['Beige','Orange','Green','Blue','Lavender','Purple','Red','Yellow','Pink','Black','White'];
const SIZES = [
 {value:'Single',label:'Single'},
 {value:'Small',label:'Small (4pcs)'},
 {value:'Large',label:'Large (6pcs)'},
 {value:'Big Bouquet',label:'Big Bouquet (7pcs)'}
];
function parseProductName(name){
 const parts=(name||'').split(' - ');
 if(parts.length<2)return null;
 const color=FLOWER_COLORS.find(c=>c.toLowerCase()===parts[0].trim().toLowerCase());
 const size=SIZES.find(s=>s.value.toLowerCase()===parts.slice(1).join(' - ').trim().toLowerCase());
 return color&&size?{color:color,size:size.value}:null;
}
const sizeOfProduct=name=>(parseProductName(name)||{}).size||'';

// Groups a customer may customize, in the order they are shown.
const OPTION_CATEGORIES=['Flower Color','Wrapper','Ribbon','Add-ons','Flower Category','Bouquet Style'];
const OPTION_GROUP_LABELS={'Flower Color':'Flower colors','Wrapper':'Wrapper paper color','Ribbon':'Ribbons','Add-ons':'Add-ons','Flower Category':'Flower category (with imported fillers)','Bouquet Style':'Bouquet style'};
const SINGLE_GROUPS=['Flower Color','Wrapper','Ribbon','Bouquet Style'];

const demoProducts = [
 {id:'demo1',name:'Beige - Small',description:'Soft beige blooms and dried accents wrapped with care.',category:'Valentines',price:1250,image_url:'https://images.unsplash.com/photo-1520763185298-1b434c919102?auto=format&fit=crop&w=900&q=85',is_available:true},
 {id:'demo2',name:'Pink - Large',description:'A gentle blush-toned bouquet for meaningful moments.',category:"Mother's Day",price:1450,image_url:'https://images.unsplash.com/photo-1494972308805-463bc619d34e?auto=format&fit=crop&w=900&q=85',is_available:true},
 {id:'demo3',name:'White - Single',description:'Cream and white blooms in a timeless arrangement.',category:'Wedding',price:1800,image_url:'https://images.unsplash.com/photo-1523438885200-e635ba2c371e?auto=format&fit=crop&w=900&q=85',is_available:true},
 {id:'demo4',name:'Orange - Big Bouquet',description:'Warm seasonal tones with preserved dried flowers.',category:'Christmas',price:1350,image_url:'https://images.unsplash.com/photo-1487530811176-3780de880c2d?auto=format&fit=crop&w=900&q=85',is_available:true}
];

// Starter rows for every customize-order group. The same rows are seeded into
// the database by supabase/migration_10_bouquet_customization.sql.
const flowerCategorySeeds=[
 ['Sola flowers',50,'Small ₱50 · Large ₱200'],
 ['Asian puny',150,'₱150 / pcs'],
 ['Cofea',150,'₱150 / pcs'],
 ['Preserved buds - blue',50,'₱50 / pcs · any color'],
 ['Preserved bloom - blue',100,'₱100 / pcs'],
 ['Posilies',100,'₱100 / pcs'],
 ['Corn husk',100,'₱100 / pcs'],
 ['Cotton balls',50,'₱50 / 1 stem'],
 ['Cotton flower',50,'₱50 / 1 stem']
];
const defaultOptions = [
 ...FLOWER_COLORS.map((c,i)=>({id:'fc'+i,category:'Flower Color',name:c,description:'Flower color',price:0,is_active:true})),
 ...FLOWER_COLORS.map((c,i)=>({id:'wc'+i,category:'Wrapper',name:c,description:'Wrapper paper color',price:0,is_active:true})),
 ...['Red','Blue','Yellow'].map((c,i)=>({id:'rb'+i,category:'Ribbon',name:c+' satin ribbon',description:'Satin ribbon',price:0,is_active:true})),
 {id:'ad0',category:'Add-ons',name:'Bobo balloons',description:'Choose the colors of the small balloons inside',price:150,is_active:true},
 {id:'ad1',category:'Add-ons',name:'Foil balloons w/ text message',description:'Type your message for the foil balloon',price:100,is_active:true},
 ...flowerCategorySeeds.map(([name,price,description],i)=>({id:'fl'+i,category:'Flower Category',name,description,price,is_active:true})),
 {id:'st0',category:'Bouquet Style',name:'Cascade',description:'Cascade bouquet · starts at ₱1,300',price:1300,is_active:true},
 {id:'st1',category:'Bouquet Style',name:'Round',description:'Round bouquet · starts at ₱1,000',price:1000,is_active:true}
];
const defaultFaqs = [
 {id:'f1',category:'Product Menu',question:'What bouquets do you offer?',answer:'We offer dried flower arrangements for special occasions and wedding bouquets. Browse the catalog to see available designs.'},
 {id:'f2',category:'Shop Availability',question:'Are you accepting orders?',answer:'Please check the shop availability notice on the website. The status is updated by the shop owner.'},
 {id:'f3',category:'Price Range',question:'How can I check the price?',answer:'Each bouquet displays its listed price. Customized bouquets show an estimated total based on the selected components.'},
 {id:'f4',category:'Bouquet Customization',question:'Can I customize a bouquet?',answer:'Yes. Open your order summary and tap Customize order under the quantity of the bouquet. You can pick flower colors, wrapper paper color, ribbons and add-ons. Wedding and big bouquet orders choose their flower category (and bouquet style) instead.'},
 {id:'f5',category:'Ordering Process',question:'How do I place an order?',answer:'Browse a bouquet, review your order summary, choose pickup or delivery, and submit it for the owner’s approval.'},
 {id:'f6',category:'Contact Information',question:'How can I contact the shop?',answer:'After an order is approved, the website will show the shop owner’s contact details and shop address.'}
];

// Turns cryptic auth failures (like "Failed to fetch") into actionable messages.
function friendlyAuthError(error){
 const msg=error?.message||'';
 if(/failed to fetch|networkerror|fetch failed|load failed|network request failed/i.test(msg))return 'Could not reach the server. Please check your internet connection, refresh the page, and try again.';
 if(/invalid login credentials/i.test(msg))return 'Incorrect email or password.';
 if(/email not confirmed/i.test(msg))return 'Please confirm your email address before logging in.';
 if(/already registered/i.test(msg))return 'An account with this email already exists. Try logging in instead.';
 if(/password should be at least/i.test(msg))return 'Password must be at least 6 characters long.';
 return msg||'Something went wrong. Please try again.';
}

// Admin workspace pages (rendered inside the sidebar shell) plus a friendly
// order-type label used across the storefront and the admin order tables.
const PH_MOBILE='(0|\\+63)9[0-9 \\-]{9,12}';
const CHAT_STATUSES=['approved','preparing','completed'];
const SHOP_ADDRESS='CRX4+F49, Quezon St, Tagum, Davao del Norte';
const adminPages=['inbox','admin','admin-orders','customers','products','options','faqs','settings'];
const defaultFlowerAttrs=[['shape',['Rose','Sunflower','Tulip']],['color',['Cream','Blush','Terracotta','Yellow','White','Mixed']],['arrangement',['Center','Far left','Far right']]].flatMap(([kind,names])=>names.map((name,i)=>({id:kind+i,kind,name,is_active:true,sort_order:i})));
// Most specific preview wins: shape+color+arrangement -> shape+color -> shape+arrangement -> shape
const findPreview=(previews,f)=>{const m=(s,c,a)=>previews.find(p=>p.shape===s&&(p.color||'')===c&&(p.arrangement||'')===a);return m(f.shape,f.color,f.placement)||m(f.shape,f.color,'')||m(f.shape,'',f.placement)||m(f.shape,'','')||null;};
const safeUrl=u=>{const s=(u||'').trim();return /^https?:[/][/]/i.test(s)?s:null;};
// Admin order review: product photo, the chosen customization list and the
// price summary for every item of the order.
function OrderReviewItems({order,products}){
 const items=order.order_items||[];
 const imgOf=id=>{const p=products.find(x=>x.id===id);return p?.image_url||'https://images.unsplash.com/photo-1494972308805-463bc619d34e?w=200';};
 return <>
  <h6>Bouquets &amp; customization</h6>
  {items.length?items.map(i=>{
   const d=i.customization_details||{};
   const custom=Array.isArray(d.customization)?d.customization:[];
   return <div className="review-item" key={i.id}>
    <img src={imgOf(i.product_id)} alt={i.item_name}/>
    <div className="grow">
     <b>{i.item_name}</b>
     <small>Quantity {i.quantity} · Unit price {money(i.unit_price)}</small>
     {custom.length>0&&<ul className="review-custom">{custom.map((c,k)=><li key={k}><span>{c.category}</span>{c.name}{Number(c.qty)>1?` × ${c.qty}`:''}{Number(c.price)>0?` — ${money(Number(c.price)*(Number(c.qty)||1))}`:' — included'}</li>)}</ul>}
     {d.base_price!==undefined&&custom.length>0&&<small className="muted">Bouquet base price {money(d.base_price)}</small>}
     {Array.isArray(d.boboColors)&&d.boboColors.length>0&&<small className="muted">Bobo balloon colors: {d.boboColors.join(', ')}</small>}
     {d.foilMessage&&<small className="muted">Foil balloon message: “{d.foilMessage}”</small>}
     {d.flower&&<ul className="review-custom"><li><span>Flower</span>{[d.flower.shape,d.flower.color,d.flower.placement].filter(Boolean).join(', ')}</li></ul>}
     {!custom.length&&!d.flower&&<small className="muted">No customization added</small>}
    </div>
    <b className="review-total">{money(i.line_total)}</b>
   </div>;
  }):<p className="muted">No items recorded.</p>}
  <div className="total-line"><span>Price summary · {items.reduce((s,i)=>s+i.quantity,0)} item(s)</span><b>{money(order.total_amount)}</b></div>
 </>;
}
const orderType=t=>{if(!t)return '—';const s=t.replace('_',' ');return s.charAt(0).toUpperCase()+s.slice(1);};

function App(){
 const [session,setSession]=useState(null), [profile,setProfile]=useState(null), [loading,setLoading]=useState(true);
 const [page,setPage]=useState('home'), [authMode,setAuthMode]=useState('login'), [notice,setNotice]=useState('');
 const [products,setProducts]=useState(demoProducts), [options,setOptions]=useState(defaultOptions), [faqs,setFaqs]=useState(defaultFaqs), [settings,setSettings]=useState({accepting_orders:true,shop_name:'Tagum Dried Flower',contact_number:'',facebook_url:'',address:'Quezon Street, Barangay Magugpo Poblacion, Tagum City, Davao del Norte'});
 const [orders,setOrders]=useState([]), [notifications,setNotifications]=useState([]), [category,setCategory]=useState('All bouquets'), [search,setSearch]=useState(''), [cart,setCart]=useState([]), [chatOpen,setChatOpen]=useState(false), [chatAnswer,setChatAnswer]=useState('');
 const [mobileNav,setMobileNav]=useState(false), [selectedOrder,setSelectedOrder]=useState(null), [editProduct,setEditProduct]=useState(null), [editOption,setEditOption]=useState(null), [editFaq,setEditFaq]=useState(null), [authError,setAuthError]=useState(''), [customers,setCustomers]=useState([]);
 const isAdmin=profile?.role==='admin';
 const [theme,setTheme]=useState(()=>{try{return localStorage.getItem('ordri-theme')||'light'}catch{return 'light'}});
useEffect(()=>{
 try{localStorage.setItem('ordri-theme',theme)}catch{}
 const mq=window.matchMedia('(prefers-color-scheme: dark)');
 const apply=()=>{const t=theme==='system'?(mq.matches?'dark':'light'):theme;document.documentElement.setAttribute('data-theme',t);document.documentElement.setAttribute('data-bs-theme',t);const m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',t==='dark'?'#141414':'#1f1f1f');};
 apply();
 if(theme==='system'){mq.addEventListener('change',apply);return()=>mq.removeEventListener('change',apply);}
},[theme]);
 const [confirmLogout,setConfirmLogout]=useState(false), [chatOrder,setChatOrder]=useState(null), [inboxFocus,setInboxFocus]=useState(null);
 const hasUnread=notifications.some(n=>!n.is_read&&n.user_id===session?.user?.id);
 useEffect(()=>{ if(!session)setNotice(''); },[session?.user?.id]);
 
 const [threads,setThreads]=useState([]);
 const inboxUnread=threads.reduce((s,t)=>s+(t.admin_unread||0),0);
 useEffect(()=>{
  if(!isAdmin||!supabase)return;
  let alive=true;
  const load=async()=>{const {data}=await supabase.from('chat_threads').select('*,customer:profiles!chat_threads_customer_id_fkey(full_name,mobile_number)').not('last_message_preview','is',null).order('last_message_at',{ascending:false});if(alive&&data)setThreads(data);};
  load();
  const ch=supabase.channel('admin-inbox').on('postgres_changes',{event:'*',schema:'public',table:'chat_threads'},()=>{load();}).subscribe();
  return()=>{alive=false;supabase.removeChannel(ch);};
 },[isAdmin]);
 const [flowerAttrs,setFlowerAttrs]=useState(defaultFlowerAttrs), [flowerPreviews,setFlowerPreviews]=useState([]);
 useEffect(()=>{ if(isSupabaseConfigured) loadData(); },[]);
 const pendingOrders=orders.filter(o=>o.status==='pending').length;
 const inAdmin=isAdmin&&adminPages.includes(page);
 useEffect(()=>{ if(!isSupabaseConfigured){setLoading(false);return;} supabase.auth.getSession().then(({data})=>setSession(data.session)).finally(()=>setLoading(false)); const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>{setSession(s);}); return ()=>subscription.unsubscribe(); },[]);
 useEffect(()=>{ if(!session){setProfile(null);setOrders([]);setNotifications([]);return;} loadProfile(); },[session?.user?.id]);
 useEffect(()=>{ if(session && profile) loadData(); },[session?.user?.id,profile?.role]);
 useEffect(()=>{ if(!isAdmin&&adminPages.includes(page))setPage('home'); },[isAdmin,page]);
 useEffect(()=>{ if(isAdmin&&['customize','wedding','summary','orders'].includes(page))setPage('admin'); else if(!isAdmin&&page==='customize')setPage('home'); },[isAdmin,page]);
 useEffect(()=>{ if(session&&profile&&page==='auth')setPage(profile.role==='admin'?'admin':'home'); },[session,profile,page]);
 async function loadProfile(){ const {data,error}=await supabase.from('profiles').select('*').eq('id',session.user.id).single(); if(error){setNotice('Your profile is not ready. Please contact the administrator.');return;} setProfile(data); }
 async function loadFlowerData(){
   const [{data:a,error:ea},{data:pv,error:ep}]=await Promise.all([supabase.from('flower_attributes').select('*').order('sort_order'),supabase.from('flower_previews').select('*').order('created_at',{ascending:false})]);
   if(!ea&&a&&a.length)setFlowerAttrs(a); if(!ep&&pv)setFlowerPreviews(pv);
 }
 async function loadData(){
   await loadFlowerData();
   const [{data:p},{data:o},{data:s},{data:f},{data:ord},{data:n}] = await Promise.all([
    supabase.from('products').select('*').order('created_at',{ascending:false}),supabase.from('customization_options').select('*').order('category'),supabase.from('shop_settings').select('*').eq('id',1).maybeSingle(),supabase.from('chatbot_faqs').select('*').order('created_at'),supabase.from('orders').select('*,order_items(*),customer:profiles!orders_customer_id_fkey(full_name,mobile_number,facebook_url)').order('created_at',{ascending:false}),supabase.from('notifications').select('*').order('created_at',{ascending:false})
   ]);
   if(p) setProducts(p); if(o) setOptions(o); if(s) setSettings(s); if(f) setFaqs(f); if(ord) setOrders(ord); if(n) setNotifications(n);
   if(isAdmin){const {data:cu}=await supabase.from('profiles').select('*').order('created_at',{ascending:false});if(cu)setCustomers(cu);}
 }
 async function signIn(e){e.preventDefault();setAuthError('');const fd=new FormData(e.currentTarget);try{const {error}=await supabase.auth.signInWithPassword({email:fd.get('email'),password:fd.get('password')});if(error)setAuthError(friendlyAuthError(error));}catch(err){setAuthError(friendlyAuthError(err));}}
 async function register(e){e.preventDefault();setAuthError('');const fd=new FormData(e.currentTarget);if(fd.get('terms')!=='on')return setAuthError('Please read and accept the Terms and Conditions to create an account.');if(fd.get('password')!==fd.get('confirm'))return setAuthError('Passwords do not match.');if(!(fd.get('mobile')||'').trim()||!(fd.get('facebook')||'').trim())return setAuthError('Mobile number and Facebook link are required so the owner can verify your orders.');try{const {data,error}=await supabase.auth.signUp({email:fd.get('email'),password:fd.get('password'),options:{data:{full_name:fd.get('name'),mobile_number:fd.get('mobile'),facebook_url:fd.get('facebook')}}});if(error)return setAuthError(friendlyAuthError(error));setNotice(data.session?'Account created. You can now place orders.':'Account created. Check your email to confirm your account.');setAuthMode('login');}catch(err){setAuthError(friendlyAuthError(err));}}
 async function signOut(){await supabase.auth.signOut();setCart([]);setChatOrder(null);setChatOpen(false);setPage('home');}
 async function refresh(){await loadData();setNotice('Information refreshed.');}
 const visibleProducts=useMemo(()=>products.filter(p=>p.is_available!==false&&(category==='All bouquets'||p.category===category)&&(`${p.name} ${p.description||''}`).toLowerCase().includes(search.toLowerCase())),[products,category,search]);
 const cartTotal=cart.reduce((sum,item)=>sum+item.unit_price*item.quantity,0);
 function addToCart(item){if(isAdmin){setNotice('Admin accounts cannot place orders from their own shop.');return;}setCart(prev=>{const found=prev.find(x=>x.key===item.key);return found?prev.map(x=>x.key===item.key?{...x,quantity:x.quantity+1}:x):[...prev,{...item,quantity:1}]});setNotice('Added to your order summary.');}
 function updateQty(key,delta){setCart(prev=>prev.map(x=>x.key===key?{...x,quantity:Math.max(1,x.quantity+delta)}:x));}
 function updateCartItem(key,patch){setCart(prev=>prev.map(x=>x.key===key?{...x,...patch}:x));}
 async function submitOrder(e){e.preventDefault();if(isAdmin){setNotice('Admin accounts cannot place orders from their own shop.');return;}if(!session){setNotice('Please log in before submitting an order.');setPage('auth');return;}if(!settings.accepting_orders){setNotice('The shop is currently not accepting new orders.');return;}if(!cart.length){setNotice('Please add a bouquet before submitting.');return;}
   const fd=new FormData(e.currentTarget);
   const fulfillment=(fd.get('fulfillment')||'pickup')==='delivery'?'delivery':'pickup';
   const deliveryAddress=(fd.get('delivery_address')||'').trim();
   if(fulfillment==='delivery'&&deliveryAddress.length<10){setNotice('Please provide the complete delivery address before submitting.');return;}
   if(fulfillment==='delivery'&&fd.get('delivery_terms')!=='on'){setNotice('Please read and accept the delivery Terms and Conditions before submitting.');return;}
   const eventDetails=cart.find(x=>x.type==='wedding')?.details||{};
   const rpcItems=cart.map(x=>({type:x.type,product_id:x.product_id||null,quantity:x.quantity,details:x.details||{}}));
   const p_note=[...cart.filter(x=>x.cardMessage).map(x=>'Message card ('+x.name+'): "'+x.cardMessage+'"'),(fd.get('note')||'').trim()].filter(Boolean).join('\n');
   let error=null;
   try{
    ({error}=await supabase.rpc('place_order',{p_items:rpcItems,p_note,p_event_details:eventDetails,p_fulfillment:fulfillment,p_delivery_address:fulfillment==='delivery'?deliveryAddress:null}));
   }catch(err){setNotice((err&&err.message)||'Could not submit your order. Refresh the page and try again.');return;}
   if(error){setNotice(error.message);return;}
   
   
   setCart([]);setNotice('Your order has been received by Tagum Dried Flower Shop ('+(fulfillment==='delivery'?'Delivery':'Pickup')+'). Please stay tuned for the owner’s response.');setPage('orders');await loadData();
 }
 async function saveProduct(e){e.preventDefault();const fd=new FormData(e.currentTarget);const color=(fd.get('color')||'').trim(),size=(fd.get('size')||'').trim();const name=(color&&size)?color+' - '+size:(editProduct?.name||'').trim();if(!name){setNotice('Please choose a flower color and a size for the product name.');return;}const file=fd.get('image_file');const hasFile=file&&file.size>0;const uploaded=hasFile?await uploadProductImage(file):null;if(hasFile&&!uploaded)return;const row={name,description:fd.get('description'),category:fd.get('category'),price:Number(fd.get('price')),image_url:uploaded||fd.get('image_url'),is_available:fd.get('available')==='on'};let result=editProduct?.id?await supabase.from('products').update(row).eq('id',editProduct.id):await supabase.from('products').insert(row);if(result.error){setNotice(result.error.message);return;}setEditProduct(null);await loadData();setNotice('Bouquet saved.');}
 async function uploadProductImage(file){if(!file)return null;if(file.size>5*1024*1024){setNotice('Image must be 5 MB or smaller.');return null;}const path=`${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g,'-')}`;const {error}=await supabase.storage.from('bouquet-images').upload(path,file,{upsert:true});if(error){setNotice(error.message);return null;}return supabase.storage.from('bouquet-images').getPublicUrl(path).data.publicUrl;}
 async function deleteProduct(id){if(!confirm('Delete this bouquet?'))return;const {error}=await supabase.from('products').delete().eq('id',id);if(error)setNotice(error.message);else{await loadData();setNotice('Bouquet deleted.');}}
 async function saveOption(e){e.preventDefault();const fd=new FormData(e.currentTarget);const row={category:fd.get('category'),name:fd.get('name'),description:fd.get('description'),price:Number(fd.get('price')),is_active:fd.get('active')==='on'};const r=editOption?.id?await supabase.from('customization_options').update(row).eq('id',editOption.id):await supabase.from('customization_options').insert(row);if(r.error){setNotice(r.error.message);return;}setEditOption(null);await loadData();}
 async function saveFaq(e){e.preventDefault();const fd=new FormData(e.currentTarget);const row={category:fd.get('category'),question:fd.get('question'),answer:fd.get('answer'),is_active:fd.get('active')==='on'};const r=editFaq?.id?await supabase.from('chatbot_faqs').update(row).eq('id',editFaq.id):await supabase.from('chatbot_faqs').insert(row);if(r.error){setNotice(r.error.message);return;}setEditFaq(null);await loadData();}
 async function decideOrder(order,status){const {error}=await supabase.from('orders').update({status}).eq('id',order.id);if(error){setNotice(error.message);return;}await loadData();setSelectedOrder(null);setNotice(`Order ${status}. Customer notification has been created.`);}
 async function setAvailability(value){const {error}=await supabase.from('shop_settings').update({accepting_orders:value,updated_at:new Date().toISOString()}).eq('id',1);if(error)setNotice(error.message);else{setSettings(s=>({...s,accepting_orders:value}));setNotice('Shop availability updated.');}}
 async function markRead(id){await supabase.from('notifications').update({is_read:true}).eq('id',id);await loadData();}
 async function markAllRead(){await supabase.from('notifications').update({is_read:true}).eq('user_id',session.user.id).eq('is_read',false);await loadData();}
async function saveProfile(e){e.preventDefault();const fd=new FormData(e.currentTarget);const row={full_name:(fd.get('full_name')||'').trim(),mobile_number:(fd.get('mobile')||'').trim(),facebook_url:(fd.get('facebook')||'').trim()};const {error}=await supabase.from('profiles').update(row).eq('id',session.user.id);if(error){setNotice(error.message);return;}setProfile(p=>({...p,...row}));setNotice('Profile updated.');}
async function changePassword(e){e.preventDefault();const form=e.currentTarget;const fd=new FormData(form);if(fd.get('pw')!==fd.get('pw2')){setNotice('Passwords do not match.');return;}const {error}=await supabase.auth.updateUser({password:fd.get('pw')});if(error){setNotice(error.message);return;}form.reset();setNotice('Password changed.');}
 async function saveSettings(e){e.preventDefault();const fd=new FormData(e.currentTarget);const row={shop_name:(fd.get('shop_name')||'').trim()||settings.shop_name,contact_number:(fd.get('contact_number')||'').trim(),facebook_url:(fd.get('facebook_url')||'').trim(),address:(fd.get('address')||'').trim()||settings.address,updated_at:new Date().toISOString()};const {error}=await supabase.from('shop_settings').update(row).eq('id',1);if(error){setNotice(error.message);return;}setSettings(s=>({...s,...row}));setNotice('Shop settings saved.');}
 async function deleteOption(id){if(!confirm('Delete this customization option?'))return;const {error}=await supabase.from('customization_options').delete().eq('id',id);if(error)setNotice(error.message);else{await loadData();setNotice('Option deleted.');}}
 async function deleteFaq(id){if(!confirm('Delete this FAQ question?'))return;const {error}=await supabase.from('chatbot_faqs').delete().eq('id',id);if(error)setNotice(error.message);else{await loadData();setNotice('FAQ deleted.');}}
 async function deleteCustomer(c){
 if(!confirm('Remove '+(c.full_name||'this customer')+'? This permanently deletes their account, orders, notifications and chat messages. This cannot be undone.'))return;
 const {error}=await supabase.rpc('admin_delete_customer',{p_customer:c.id});
 if(error){setNotice(error.message);return;}
 await loadData();setNotice('Customer removed.');
 }
 async function clearPendingOrders(){
 const n=orders.filter(o=>o.status==='pending').length;
 if(!n){setNotice('There are no pending orders to clear.');return;}
 if(!confirm('Delete all '+n+' pending order(s)? Customers will not be notified. This cannot be undone.'))return;
 const {data,error}=await supabase.rpc('admin_clear_pending_orders');
 if(error){setNotice(error.message);return;}
 await loadData();setNotice((typeof data==='number'?data:n)+' pending order(s) cleared.');
 }
 const nav=(target,label,Icon)=> <button className={`nav-link ${page===target?'active':''}`} onClick={()=>{setPage(target);setMobileNav(false);}}><Icon size={17}/><span>{label}</span></button>;
 if(loading)return <div className="loading-screen"><img className="loading-logo" src={logo} alt="Tagum Dried Flowers"/><p>Preparing something lovely...</p></div>;
 if(!isSupabaseConfigured)return <SetupScreen/>;
 return <div className={'app-shell'+(isAdmin?' is-admin':'')}>
  <div className="announce"><span>{settings.accepting_orders?'Handmade dried flower bouquets · Tagum City, Davao del Norte':'New orders are temporarily paused'}</span></div>
  <header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileNav(!mobileNav)}><Menu/></button><button className="brand" onClick={()=>setPage('home')}><img className="brand-logo" src={logo} alt="Tagum Dried Flowers logo"/><span><b>Tagum Dried Flowers</b><small>by VGC flower shop</small></span></button><nav className="desktop-nav">{nav('home','Home',Leaf)}{nav('catalog','Occasions',Flower2)}{isAdmin&&<button className={`nav-link ${inAdmin?'active':''}`} onClick={()=>{setPage('admin');setMobileNav(false);}}><LayoutDashboard size={17}/><span>Admin</span></button>}</nav><div className="top-actions">{session&&!isAdmin&&<button className="icon-btn orders-btn" onClick={()=>setPage('orders')} title="My orders"><ClipboardList size={19}/>{hasUnread&&<i className="notif-dot"/>}</button>}{!session&&<button className="icon-btn" onClick={()=>setTheme(theme==='dark'?'light':'dark')} title="Toggle theme">{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>}{session?<><AccountMenu profile={profile} isAdmin={isAdmin} setPage={setPage}/><button className="icon-btn" onClick={()=>setConfirmLogout(true)} title="Log out"><LogOut size={18}/></button></>:<button className="btn btn-green btn-sm" onClick={()=>{setPage('auth');setAuthMode('login')}}>Log in</button>}</div></header>
  {mobileNav&&<div className="mobile-nav">{nav('home','Home',Leaf)}{nav('catalog','Occasions',Flower2)}{session&&!isAdmin&&nav('orders','My orders',ClipboardList)}{isAdmin&&<button className={`nav-link ${inAdmin?'active':''}`} onClick={()=>{setPage('admin');setMobileNav(false);}}><LayoutDashboard size={17}/><span>Admin workspace</span></button>}</div>}
  {notice&&<NoticeModal text={notice} close={()=>setNotice('')}/>}
  <main>{isAdmin&&!inAdmin&&<div className="admin-banner">You are viewing the storefront as the shop owner. Ordering is disabled for admin accounts.</div>}
   {page==='home'&&<HomePage setPage={setPage} setCategory={setCategory} products={products} accepting={settings.accepting_orders} chatOpen={chatOpen} setChatOpen={setChatOpen} faqs={faqs} chatAnswer={chatAnswer} setChatAnswer={setChatAnswer}/>}
   {page==='auth'&&<AuthPage mode={authMode} setMode={setAuthMode} signIn={signIn} register={register} error={authError}/>}
   {page==='catalog'&&<><CatalogPage products={visibleProducts} category={category} setCategory={setCategory} search={search} setSearch={setSearch} addToCart={addToCart} setPage={setPage} accepting={settings.accepting_orders}/></>}
   {page==='profile'&&session&&<ProfilePage profile={profile} email={session.user.email} saveProfile={saveProfile} changePassword={changePassword}/>}
{page==='appearance'&&<AppearancePage theme={theme} setTheme={setTheme}/>}

   {page==='summary'&&<SummaryPage cart={cart} total={cartTotal} updateQty={updateQty} updateCartItem={updateCartItem} remove={key=>setCart(c=>c.filter(x=>x.key!==key))} submitOrder={submitOrder} accepting={settings.accepting_orders} setPage={setPage} options={options}/>}
   {page==='orders'&&<OrdersPage orders={orders.filter(o=>o.customer_id===session?.user?.id)} notifications={notifications.filter(n=>n.user_id===session?.user?.id)} markRead={markRead} markAll={markAllRead} settings={settings} openChat={o=>{setChatOrder(o);setChatOpen(true);}}/>}
   {inAdmin&&<section className="container"><AdminShell page={page} setPage={setPage} pending={pendingOrders} inboxUnread={inboxUnread} settings={settings}>
    {page==='admin'&&<AdminDashboard profile={profile} products={products} orders={orders} options={options} faqs={faqs} settings={settings} pending={pendingOrders} setAvailability={setAvailability} setSelectedOrder={setSelectedOrder} setPage={setPage} refresh={refresh}/>}
    {page==='admin-orders'&&<AdminOrders orders={orders} setSelectedOrder={setSelectedOrder} clearPending={clearPendingOrders}/>}
    {page==='customers'&&<CustomersAdmin customers={customers} deleteCustomer={deleteCustomer}/>}
    {page==='inbox'&&<InboxAdmin threads={threads} session={session} focus={inboxFocus} clearFocus={()=>setInboxFocus(null)}/>}
    {page==='products'&&<ProductsAdmin products={products} setEditProduct={setEditProduct} deleteProduct={deleteProduct}/>}
    {page==='options'&&<OptionsAdmin options={options} setEditOption={setEditOption} deleteOption={deleteOption}/>}
    {page==='faqs'&&<FaqsAdmin faqs={faqs} setEditFaq={setEditFaq} deleteFaq={deleteFaq}/>}
    {page==='settings'&&<ShopSettingsPage settings={settings} setAvailability={setAvailability} saveSettings={saveSettings}/>}
   </AdminShell></section>}
  </main>
  <footer className="footer"><div className="container footer-grid">
   <div className="footer-brand"><div className="brand"><img className="brand-logo" src={logo} alt="Tagum Dried Flowers logo"/><span><b>Tagum Dried Flowers</b><small>by VGC flower shop</small></span></div><p>Thoughtful dried flower arrangements, made for meaningful moments.</p></div>
   <div className="footer-contact"><h4>Visit &amp; contact</h4><ul>
    <li><span>Address</span><a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(SHOP_ADDRESS)} target="_blank" rel="noreferrer">{SHOP_ADDRESS}</a></li>
    <li><span>Contact number</span>{(settings.contact_number||'').trim()?<a href={'tel:'+settings.contact_number.replace(/[^0-9+]/g,'')}>{settings.contact_number}</a>:<em>Not available yet</em>}</li>
    <li><span>Facebook</span>{safeUrl(settings.facebook_url)?<a href={safeUrl(settings.facebook_url)} target="_blank" rel="noreferrer">{settings.facebook_url.replace(/^https?:\/\/(www\.)?/i,'')}</a>:<em>Not available yet</em>}</li>
   </ul></div>
   <small className="footer-copy">© {new Date().getFullYear()} {settings.shop_name||'Tagum Dried Flower'} · Tagum City, Davao del Norte</small>
  </div></footer>
  {!isAdmin&&<ChatWidget open={chatOpen} setOpen={setChatOpen} faqs={faqs} session={session} chatOrder={chatOrder} clearChatOrder={()=>setChatOrder(null)} goLogin={()=>{setChatOpen(false);setAuthMode('login');setPage('auth');}}/>}
  {cart.length>0&&!isAdmin&&<button className="floating-cart" onClick={()=>setPage('summary')}><ShoppingBag size={18}/> Order summary <span>{cart.length}</span><b>{money(cartTotal)}</b></button>}
  {confirmLogout&&<Modal title="Log out?" close={()=>setConfirmLogout(false)}><p>Are you sure you want to log out of your account?</p><div className="admin-form-actions"><button className="btn btn-outline-green" onClick={()=>setConfirmLogout(false)}>Stay logged in</button><button className="btn btn-green" onClick={async()=>{setConfirmLogout(false);await signOut();}}>Yes, log out</button></div></Modal>}
  {editProduct&&<Modal title={editProduct.id?'Edit bouquet':'Add bouquet'} close={()=>setEditProduct(null)}><form onSubmit={saveProduct} className="form-grid"><ProductNameFields name={editProduct.name}/><Field label="Occasion category" name="category" defaultValue={editProduct.category||productCategories[0]} options={productCategories}/><Field label="Price (₱)" name="price" type="number" min="0" step="0.01" required defaultValue={editProduct.price||0}/><Field label="Image URL" name="image_url" defaultValue={editProduct.image_url||''} wide/><label className="field wide"><span>Or upload a photo (max 5 MB)</span><input className="form-control" type="file" name="image_file" accept="image/*"/></label><Field label="Description" name="description" defaultValue={editProduct.description||''} wide/><label className="checkline"><input type="checkbox" name="available" defaultChecked={editProduct.is_available!==false}/> Available to customers</label><button className="btn btn-green" type="submit">Save bouquet</button></form></Modal>}
  {editOption&&<Modal title={editOption.id?'Edit option':'Add customization option'} close={()=>setEditOption(null)}><form onSubmit={saveOption} className="form-grid"><Field label="Category" name="category" defaultValue={editOption.category||OPTION_CATEGORIES[0]} options={OPTION_CATEGORIES}/><Field label="Option name" name="name" defaultValue={editOption.name}/><Field label="Price (₱)" name="price" type="number" min="0" step="0.01" required defaultValue={editOption.price||0}/><Field label="Description" name="description" defaultValue={editOption.description||''} placeholder="Short note or pricing, e.g. ₱150 per piece" wide/><label className="checkline"><input type="checkbox" name="active" defaultChecked={editOption.is_active!==false}/> Active</label><button className="btn btn-green">Save option</button></form></Modal>}
  {editFaq&&<Modal title={editFaq.id?'Edit FAQ':'Add FAQ'} close={()=>setEditFaq(null)}><form onSubmit={saveFaq} className="form-grid"><Field label="Category" name="category" defaultValue={editFaq.category||'Product Menu'} options={['Product Menu','Shop Availability','Price Range','Bouquet Customization','Ordering Process','Contact Information']}/><Field label="Question" name="question" defaultValue={editFaq.question||''} wide/><Field label="Answer" name="answer" defaultValue={editFaq.answer||''} wide/><label className="checkline"><input type="checkbox" name="active" defaultChecked={editFaq.is_active!==false}/> Active</label><button className="btn btn-green">Save FAQ</button></form></Modal>}
  {selectedOrder&&<Modal title={`Order ${selectedOrder.id.slice(0,8).toUpperCase()}`} close={()=>setSelectedOrder(null)}><div className="order-detail"><p><b>Customer:</b> {selectedOrder.customer?.full_name||selectedOrder.customer_id}</p><p><b>Mobile:</b> {selectedOrder.customer?.mobile_number||'Not provided'}</p><p><b>Facebook:</b> {safeUrl(selectedOrder.customer?.facebook_url)?<a href={safeUrl(selectedOrder.customer?.facebook_url)} target="_blank" rel="noreferrer">{selectedOrder.customer.facebook_url}</a>:'Not provided'}</p><p><b>Order date:</b> {new Date(selectedOrder.created_at).toLocaleString()}</p><p><b>Total:</b> {money(selectedOrder.total_amount)}</p><p><b>Type:</b> {selectedOrder.order_type?.replace('_',' ')}</p><p><b>Fulfillment:</b> {selectedOrder.fulfillment==='delivery'?'Delivery':selectedOrder.fulfillment==='pickup'?'Pickup':'Not specified'}{selectedOrder.fulfillment==='delivery'&&selectedOrder.delivery_address?<><br/><b>Delivery address:</b> {selectedOrder.delivery_address}</>:''}</p><p><b>Customer note:</b> {selectedOrder.customer_note||'None'}</p><OrderReviewItems order={selectedOrder} products={products}/>{CHAT_STATUSES.includes(selectedOrder.status)&&<button className="btn btn-outline-green w-100 mt-3" onClick={()=>{setInboxFocus({customerId:selectedOrder.customer_id,orderId:selectedOrder.id,customer:selectedOrder.customer});setSelectedOrder(null);setPage('inbox');}}>Chat with customer</button>}<OrderStatusActions order={selectedOrder} decide={decideOrder}/>{selectedOrder.status==='pending'&&<div className="d-flex gap-2 mt-4"><button className="btn btn-green flex-fill" onClick={()=>decideOrder(selectedOrder,'approved')}><Check size={16}/> Approve</button><button className="btn btn-outline-danger flex-fill" onClick={()=>decideOrder(selectedOrder,'disapproved')}><XCircle size={16}/> Disapprove</button></div>}</div></Modal>}
 </div>;
}

function SetupScreen(){return <div className="setup-wrap"><div className="setup-card"><div className="brand-mark large"><Flower2 size={32}/></div><h1>Connect your Supabase project</h1><p>Tagum Dried Flowers is ready. Add your Supabase project URL and anon key to a <code>.env</code> file, then run the SQL setup script included in this project.</p><ol><li>Copy <code>.env.example</code> to <code>.env</code>.</li><li>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.</li><li>Run <code>supabase/schema.sql</code> in the Supabase SQL Editor.</li><li>Create your owner account and promote it to admin using the SQL command in README.</li></ol></div></div>}
function HomePage({setPage,setCategory,products,accepting,chatOpen,setChatOpen,faqs,chatAnswer,setChatAnswer}){return <><section className="hero container"><div className="hero-copy"><h1>For the moments<br/>words aren’t enough.</h1><p>Dried flower bouquets made to order in Tagum City.</p><div className="hero-actions"><button className="btn btn-green" onClick={()=>setPage('catalog')}>Explore bouquets <ArrowRight size={16}/></button><span className={`availability ${accepting?'open':'closed'}`}><i/> {accepting?'Shop is accepting orders':'Orders temporarily closed'}</span></div></div><div className="hero-image"><img src="https://images.unsplash.com/photo-1520763185298-1b434c919102?auto=format&fit=crop&w=1300&q=90"/></div></section><section className="container section-block"><div className="section-heading"><div><h2>A bouquet for every chapter.</h2></div><button className="text-link" onClick={()=>setPage('catalog')}>Explore the shop <ArrowRight size={15}/></button></div><div className="category-cards"><button onClick={()=>setPage('catalog')} className="category-card"><img src="https://images.unsplash.com/photo-1494972308805-463bc619d34e?auto=format&fit=crop&w=800&q=85"/><span><b>Everyday & special occasions</b><i>Birthdays, anniversaries, and simply because.</i></span></button><button onClick={()=>{setCategory&&setCategory('Wedding');setPage('catalog');}} className="category-card"><img src="https://images.unsplash.com/photo-1523438885200-e635ba2c371e?auto=format&fit=crop&w=800&q=85"/><span><b>Wedding flowers</b><i>A floral story made for your wedding day.</i></span></button><button onClick={()=>setPage('catalog')} className="category-card"><img src="https://images.unsplash.com/photo-1487530811176-3780de880c2d?auto=format&fit=crop&w=800&q=85"/><span><b>Customize your bouquet</b><i>Tap Customize order in your order summary to choose colors, wrapper and ribbons.</i></span></button></div></section><section className="container mini-products"><div className="section-heading"><div><h2>Thoughtful picks.</h2></div><button className="text-link" onClick={()=>setPage('catalog')}>View all <ArrowRight size={15}/></button></div><ProductCarousel products={products.filter(p=>p.is_available!==false)}/></section></>}

const QUICK_REPLIES=[
 {q:'Bouquet pricing',a:'Every bouquet shows its listed price. For a custom bouquet, the builder adds up your chosen flowers, ribbon, wrapper and add-ons into an estimated total. The owner confirms the final price when reviewing your order.'},
 {q:'Tagum delivery',a:'The website does not process delivery or tracking. Once the owner approves your order, you will receive their contact details so you can arrange pickup or delivery within Tagum directly. You can also message the owner here to ask about your area.'},
 {q:'Owner approval process',a:'Orders are submitted as pending and are never auto-approved. The owner reviews each request, then approves or declines it. You will get an in-site notification either way, and an approved order includes the shop contact details. No online payment is collected.'},
 {q:'Flower care',a:'Keep dried flowers away from direct sunlight, moisture and humidity, and do not put them in water. Display them in a dry, well-ventilated spot and dust gently with a soft brush or a cool, low hair-dryer setting.'}
];
const fmtTime=iso=>new Date(iso).toLocaleTimeString('en-PH',{hour:'numeric',minute:'2-digit'});
const fmtWhen=iso=>{const d=new Date(iso);return d.toDateString()===new Date().toDateString()?fmtTime(iso):d.toLocaleDateString('en-PH',{month:'short',day:'numeric'});};
const mergeMsgs=(prev,incoming)=>{const map=new Map(prev.map(x=>[x.id,x]));incoming.forEach(x=>map.set(x.id,{...map.get(x.id),...x}));return [...map.values()].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));};
async function postChatMessage({threadId,uid,role,body,file,orderId}){
 let image_path=null;
 if(file){
  if(!file.type.startsWith('image/'))return {data:null,error:{message:'Only image files can be sent.'}};
  if(file.size>5*1024*1024)return {data:null,error:{message:'Image must be 5 MB or smaller.'}};
  const path=threadId+'/'+Date.now()+'-'+file.name.replace(/[^a-zA-Z0-9.-]/g,'-');
  const up=await supabase.storage.from('chat-images').upload(path,file,{contentType:file.type});
  if(up.error)return {data:null,error:up.error};
  image_path=path;
 }
 const row={thread_id:threadId,sender_id:uid,sender_role:role,body:body||'',image_path};
 if(orderId)row.order_id=orderId;
 return await supabase.from('chat_messages').insert(row).select().single();
}
function ChatImage({path}){
 const [url,setUrl]=useState('');
 useEffect(()=>{let alive=true;supabase.storage.from('chat-images').createSignedUrl(path,3600).then(({data})=>{if(alive&&data)setUrl(data.signedUrl);});return()=>{alive=false;};},[path]);
 return url?<a href={url} target="_blank" rel="noreferrer"><img className="msg-img" src={url} alt="Shared photo"/></a>:<div className="msg-img placeholder"/>;
}
function MessageList({messages,meRole,onLike}){
 const box=useRef(null);
 useEffect(()=>{if(box.current)box.current.scrollTop=box.current.scrollHeight;},[messages.length]);
 return <div className="msg-list" ref={box}>{messages.length===0&&<p className="msg-empty">No messages yet. Say hello!</p>}{messages.map(m=>{const mine=m.sender_role===meRole;return <div key={m.id} className={'msg '+(mine?'me':'them')}>{m.order_id&&<span className="msg-order">Order #{m.order_id.slice(0,8).toUpperCase()}</span>}<div className="msg-row"><div className={'msg-bubble'+(m.image_path?' has-img':'')}>{m.image_path&&<ChatImage path={m.image_path}/>}{m.body&&<span>{m.body}</span>}</div>{!mine&&onLike&&<button type="button" className={'like-btn'+(m.is_liked?' on':'')} onClick={()=>onLike(m.id)} aria-label={m.is_liked?'Remove like':'Like message'} title={m.is_liked?'Unlike':'Like'}>{m.is_liked?'❤':'♡'}</button>}{mine&&m.is_liked&&<span className="liked-tag" title="Liked">❤</span>}</div><small>{fmtTime(m.created_at)}</small></div>;})}</div>;
}
const EMOJIS=['😊','😀','😍','🥰','😂','😉','🙏','👍','👏','🎉','❤️','💐','🌸','🌷','🌹','🌻','🌼','🌿','✨','🎁','😢','😮','🙌','👌'];
function MsgComposer({onSend,placeholder}){
 const [text,setText]=useState('');
 const [busy,setBusy]=useState(false);
 const [picker,setPicker]=useState(false);
 const [file,setFile]=useState(null);
 const [preview,setPreview]=useState('');
 const [warn,setWarn]=useState('');
 const ta=useRef(null);
 const fileRef=useRef(null);
 useEffect(()=>{if(!file){setPreview('');return;}const u=URL.createObjectURL(file);setPreview(u);return()=>URL.revokeObjectURL(u);},[file]);
 const pickFile=e=>{const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;if(!f.type.startsWith('image/')){setWarn('Only image files can be sent.');return;}if(f.size>5*1024*1024){setWarn('Image must be 5 MB or smaller.');return;}setWarn('');setFile(f);};
 const send=async()=>{const body=text.trim();if((!body&&!file)||busy)return;setBusy(true);const ok=await onSend(body,file);if(ok){setText('');setFile(null);setPicker(false);}setBusy(false);};
 const addEmoji=e=>{const el=ta.current;const s=el?el.selectionStart:text.length;const en=el?el.selectionEnd:text.length;const next=(text.slice(0,s)+e+text.slice(en)).slice(0,2000);setText(next);setTimeout(()=>{if(el){el.focus();const p=s+e.length;el.setSelectionRange(p,p);}},0);};
 return <div className="msg-composer-wrap">
  {warn&&<div className="field-error" style={{padding:'6px 12px'}}>{warn}</div>}
  {preview&&<div className="attach-preview"><img src={preview} alt="Selected"/><button type="button" onClick={()=>setFile(null)} aria-label="Remove photo">✕</button></div>}
  {picker&&<div className="emoji-panel">{EMOJIS.map(e=><button type="button" key={e} onClick={()=>addEmoji(e)}>{e}</button>)}</div>}
  <div className="msg-composer">
   <button type="button" className="emoji-toggle" onClick={()=>setPicker(p=>!p)} aria-label="Emoji" title="Emoji">☺</button>
   <button type="button" className="emoji-toggle" onClick={()=>fileRef.current&&fileRef.current.click()} aria-label="Send a photo" title="Send a photo"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 9"/></svg></button>
   <input ref={fileRef} type="file" accept="image/*" onChange={pickFile} hidden/>
   <textarea ref={ta} rows="1" value={text} maxLength={2000} placeholder={placeholder} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}}}/>
   <button className="btn btn-green btn-sm" disabled={(!text.trim()&&!file)||busy} onClick={send}>{busy?'...':'Send'}</button>
  </div>
 </div>;
}

function LiveChat({session,onBack,order,onClearOrder}){
 const [thread,setThread]=useState(null);
 const [messages,setMessages]=useState([]);
 const [error,setError]=useState('');
 const del=async()=>{if(!thread||!confirm('Delete this whole conversation?'))return;const {error:e}=await supabase.rpc('delete_chat_thread',{p_thread:thread.id});if(e){setError(e.message);return;}setMessages([]);};
 const uid=session.user.id;
 useEffect(()=>{
  let alive=true,channel=null;
  (async()=>{
   const {data:t,error:e}=await supabase.rpc('get_my_chat_thread');
   if(!alive)return;
   if(e||!t){setError((e&&e.message)||'Could not open the chat.');return;}
   setThread(t);
   channel=supabase.channel('chat-'+t.id).on('postgres_changes',{event:'*',schema:'public',table:'chat_messages',filter:'thread_id=eq.'+t.id},payload=>{
    if(payload.eventType==='DELETE'){setMessages(prev=>prev.filter(x=>x.id!==payload.old.id));return;}
    const m=payload.new;if(!alive||!m||!m.id)return;
    setMessages(prev=>mergeMsgs(prev,[m]));
    if(m.sender_role==='admin')supabase.rpc('mark_chat_read',{p_thread:t.id}).then(()=>{});
   }).subscribe();
   const {data:ms}=await supabase.from('chat_messages').select('*').eq('thread_id',t.id).order('created_at',{ascending:true}).limit(300);
   if(alive&&ms)setMessages(prev=>mergeMsgs(prev,ms));
   await supabase.rpc('mark_chat_read',{p_thread:t.id});
  })();
  return()=>{alive=false;if(channel)supabase.removeChannel(channel);};
 },[uid]);
 const send=async(body,file)=>{
  if(!thread)return false;
  const {data,error:e}=await postChatMessage({threadId:thread.id,uid,role:'customer',body,file,orderId:order?order.id:null});
  if(e){setError(e.message);return false;}
  setError('');setMessages(prev=>mergeMsgs(prev,[data]));return true;
 };
 const like=async id=>{const {data,error:e}=await supabase.rpc('toggle_chat_like',{p_message:id});if(e){setError(e.message);return;}if(data)setMessages(prev=>mergeMsgs(prev,[data]));};
 return <div className="live-chat">
  <div className="live-sub"><button className="text-link" onClick={onBack}>&larr; FAQs</button><button className="text-link" onClick={del}>Delete chat</button></div>
  {order&&<div className="order-context"><span>Regarding order #{order.id.slice(0,8).toUpperCase()}</span><button type="button" onClick={onClearOrder} aria-label="Clear order">✕</button></div>}
  {error&&<div className="field-error" style={{padding:'8px 14px'}}>{error}</div>}
  <MessageList messages={messages} meRole="customer" onLike={like}/>
  <MsgComposer onSend={send} placeholder={thread?'Type your message...':'Connecting...'}/>
 </div>;
}

function ChatWidget({open,setOpen,faqs,session,goLogin,chatOrder,clearChatOrder}){
 const [view,setView]=useState('faq');
 const [log,setLog]=useState([]);
 const [more,setMore]=useState(false);
 const [needLogin,setNeedLogin]=useState(false);
 const [unread,setUnread]=useState(0);
 const bodyRef=useRef(null);
 useEffect(()=>{if(open&&chatOrder)setView('live');},[open,chatOrder]);
 const uid=session&&session.user?session.user.id:null;
 useEffect(()=>{
  setUnread(0);
  if(!uid){setView('faq');return;}
  let alive=true;
  supabase.from('chat_threads').select('customer_unread').eq('customer_id',uid).maybeSingle().then(({data})=>{if(alive&&data)setUnread(data.customer_unread||0);});
  const ch=supabase.channel('chat-badge-'+uid).on('postgres_changes',{event:'*',schema:'public',table:'chat_threads',filter:'customer_id=eq.'+uid},p=>{if(alive&&p.new)setUnread(p.new.customer_unread||0);}).subscribe();
  return()=>{alive=false;supabase.removeChannel(ch);};
 },[uid]);
 useEffect(()=>{if(bodyRef.current&&view==='faq')bodyRef.current.scrollTop=bodyRef.current.scrollHeight;},[log.length,needLogin,view,more]);
 const openLive=async()=>{
  const {data}=await supabase.auth.getSession();
  if(!data.session){setNeedLogin(true);return;}
  setNeedLogin(false);setView('live');
 };
 const extra=(faqs||[]).filter(f=>f.is_active!==false);
 return <div className="chat-widget">
  <button className="chat-launch" onClick={()=>setOpen(!open)}><MessageCircle size={18}/>{open?'Close assistant':'Ask our assistant'}{!open&&unread>0&&<span className="chat-badge">{unread}</span>}</button>
  {open&&<div className="chat-panel">
   <div className="chat-head"><div><b>{view==='live'?'Message the owner':'Tagum Dried Flowers assistant'}</b></div><button onClick={()=>setOpen(false)}><X size={17}/></button></div>
   {view==='live'&&session?<div className="chat-body live"><LiveChat session={session} onBack={()=>setView('faq')} order={chatOrder} onClearOrder={clearChatOrder}/></div>
   :<div className="chat-body" ref={bodyRef}>
    <div className="chat-bubble">Hi! Tap a question below, or message the owner directly.</div>
    {log.map((x,i)=><React.Fragment key={i}><div className="chat-bubble mine">{x.q}</div><div className="chat-bubble answer">{x.a}</div></React.Fragment>)}
    <div className="chat-quick-label">Quick questions</div>
    {QUICK_REPLIES.map(r=><button className="faq-choice" key={r.q} onClick={()=>setLog(l=>[...l,r])}>{r.q} <ArrowRight size={13}/></button>)}
    {extra.length>0&&<button className="chat-more" onClick={()=>setMore(m=>!m)}>{more?'Fewer questions':'More questions'}</button>}
    {more&&extra.map(f=><button className="faq-choice" key={f.id} onClick={()=>setLog(l=>[...l,{q:f.question,a:f.answer}])}>{f.question} <ArrowRight size={13}/></button>)}
    {needLogin&&<div className="chat-bubble answer">Please log in first to message the owner.<br/><button className="btn btn-green btn-sm mt-2" onClick={goLogin}>Log in</button></div>}
    <button className="btn btn-green chat-live-btn" onClick={openLive}>Message Owner / Live Chat{unread>0&&<span className="chat-badge">{unread}</span>}</button>
   </div>}
  </div>}
 </div>;
}
// ---------------------------------------------------------------------
// Terms & Conditions. Two sets: the general shop terms that every customer
// accepts when creating an account, and the extra terms that only apply to
// delivered orders (accepted at checkout, right before submitting).
// ---------------------------------------------------------------------
const TERMS_ACCOUNT=[
 ['Who these terms are between','These Terms and Conditions are between you and Tagum Dried Flowers by VGC flower shop, Quezon Street, Barangay Magugpo Poblacion, Tagum City, Davao del Norte (the “Shop”). Creating an account on this website means you have read and accepted them.'],
 ['Your account','You agree to give your real and current name, mobile number and Facebook link so the owner can verify and coordinate your orders. Keep your password confidential — you are responsible for everything ordered through your account. One account per person. The Shop may suspend accounts used for fraud, abuse or repeated false orders.'],
 ['Orders are requests','Every order you submit is a request, not a confirmed booking. Nothing is reserved until the Shop owner approves the order and contacts you. Submitting an order does not oblige the Shop to accept it.'],
 ['Prices and payment','The prices shown online are base prices for the bouquet. The final price — including customizations, add-ons and any delivery fee — is confirmed by the owner before the order is finalized. No online payment is collected on this website; payment is arranged directly with the owner after approval.'],
 ['Customizations and natural materials','Colors, wrapper paper, ribbons, flower categories and add-ons are chosen from the options offered at the time of ordering. Dried flowers are natural materials, so slight differences in color, size, shape and texture compared to the photos may occur. If a chosen option is out of stock, the owner will contact you about a substitute.'],
 ['Changes and cancellations','Contact the owner as early as possible for any change or cancellation. Once preparation or arrangement has started, changes and cancellations may no longer be possible.'],
 ['Your personal information','Your mobile number, Facebook link and delivery details are used only to verify your account, coordinate your orders and send approval notifications. They are not sold or shared with third parties.'],
 ['Availability of the website','The Shop may temporarily turn off order acceptance for maintenance, holidays or high demand. The website may also be unavailable from time to time for reasons beyond the Shop’s control.']
];
const TERMS_DELIVERY=[
 ['Complete and accurate delivery details','You must provide a complete and accurate delivery address (house number, street, barangay and a clear landmark) together with the recipient’s name and contact number. The Shop is not responsible for delays, mis-delivery or non-delivery caused by incomplete, unclear or incorrect details you supply.'],
 ['Delivery fee, date and time','Any delivery fee, the delivery date and the time window are confirmed by the owner after your order is approved. Unless the owner states otherwise, the total shown on this website covers the bouquet itself and not the delivery fee.'],
 ['Someone must receive the order','The recipient or an authorized person must be available to receive the order during the agreed time window. If nobody receives it, the order returns to the shop and a redelivery may require an additional fee and will be rescheduled.'],
 ['Handover and risk of loss','Risk and ownership pass to you once the order is handed over to the recipient. Please report any damage, missing item or wrong item within 24 hours of delivery with a photo so the owner can assess it.'],
 ['Delays beyond our control','Weather, heavy traffic, road closures, calamities and other events beyond the Shop’s control may delay delivery. The owner will inform you as soon as possible.'],
 ['Delivery area','Deliveries are made only to areas and schedules the owner accepts. Orders outside the agreed area may be declined or charged separately.'],
 ['Your agreement','Ticking the box at checkout means you accept these delivery terms together with the general Terms and Conditions of Tagum Dried Flowers by VGC flower shop.']
];
function TermsModal({title,intro,sections,onClose}){
 return <Modal wide title={title} close={onClose}>
  <div className="terms-scroll">
   {intro&&<p className="terms-intro">{intro}</p>}
   <div className="terms-body">{sections.map(([h,p])=><section key={h}><h4>{h}</h4><p>{p}</p></section>)}</div>
  </div>
  <div className="terms-footer"><button className="btn btn-green" onClick={onClose}>Close</button></div>
 </Modal>;
}
function AuthPage({mode,setMode,signIn,register,error}){
 const [showTerms,setShowTerms]=useState(false);
 return <section className="auth-wrap"><div className="auth-art"><img src="https://images.unsplash.com/photo-1520763185298-1b434c919102?auto=format&fit=crop&w=1000&q=90"/><div><h2>Flowers that<br/>feel like you.</h2></div></div><div className="auth-form"><h1>{mode==='login'?'Welcome back.':'Create your account.'}</h1>{error&&<div className="alert alert-danger py-2">{error}</div>}{mode==='login'?<form onSubmit={signIn}><Field label="Email address" name="email" type="email"/><Field label="Password" name="password" type="password"/><button className="btn btn-green w-100 mt-3">Log in</button></form>:<form onSubmit={register}><Field label="Full name" name="name"/><Field label="Email address" name="email" type="email"/><Field label="Mobile number" name="mobile" placeholder="09XX XXX XXXX" pattern={PH_MOBILE} msg="Enter a valid PH mobile number, e.g. 0917 123 4567."/><Field label="Facebook account link" name="facebook" type="url" placeholder="https://facebook.com/your-profile" msg="Enter a full link starting with https://"/><div className="form-grid two"><Field label="Password" name="password" type="password" minLength={6}/><Field label="Confirm password" name="confirm" type="password" required/></div><label className="checkline terms-check"><input type="checkbox" name="terms" required/> I read and agree to <button type="button" className="terms-link" onClick={()=>setShowTerms(true)}>terms and conditions</button></label><button className="btn btn-green w-100 mt-3">Create account</button></form>}<p className="auth-switch">{mode==='login'?"New to Tagum Dried Flowers?":"Already have an account?"} <button onClick={()=>setMode(mode==='login'?'register':'login')}>{mode==='login'?'Create an account':'Log in'}</button></p></div>{showTerms&&<TermsModal title="Terms and Conditions" sections={TERMS_ACCOUNT} onClose={()=>setShowTerms(false)}/>}</section>;
}
function CatalogPage({products,category,setCategory,search,setSearch,addToCart,setPage,accepting}){return <section className="container page-section"><div className="page-title"><h1>Say it with something lovely.</h1><span className={`availability ${accepting?'open':'closed'}`}><i/>{accepting?'Accepting orders today':'Not accepting orders right now'}</span></div><div className="catalog-tools"><PillCarousel>{occasions.map(c=><button className={category===c?'selected':''} onClick={e=>{setCategory(c);e.currentTarget.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});}} key={c}>{c}</button>)}</PillCarousel><label className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search bouquets"/></label></div>{products.length?<div className="product-grid catalog-grid">{products.map(p=><article className="product-card" key={p.id}><div className="product-photo"><img src={p.image_url||'https://images.unsplash.com/photo-1494972308805-463bc619d34e?w=600'}/><span className="photo-tag">{p.category}</span></div><div className="product-info"><b>{p.name}</b><p>{p.description}</p><div><strong>{money(p.price)}</strong><button className="text-link" disabled={!accepting} onClick={()=>addToCart({key:`product-${p.id}`,type:'product',product_id:p.id,image_url:p.image_url||'',name:p.name,unit_price:Number(p.price),details:{category:p.category,size:sizeOfProduct(p.name),base_price:Number(p.price)}})}>Add to order <Plus size={15}/></button></div></div></article>)}</div>:<div className="empty-state"><Flower2 size={32}/><h3>No bouquets found</h3><p>Try another occasion or search term.</p></div>}</section>}
// ---------------------------------------------------------------------
// "Customize order" — opened from the order summary, right under the
// quantity controls of an order item. Which groups appear depends on the
// bouquet: wedding bouquets, big bouquets and standard bouquets differ.
// ---------------------------------------------------------------------
function CustomizeOrderModal({item,options,onClose,onSave}){
 const category=item.details?.category||'';
 const size=item.details?.size||sizeOfProduct(item.name);
 const mode=category==='Wedding'?'wedding':size==='Big Bouquet'?'big':'standard';
 const active=(options||[]).filter(o=>o.is_active!==false);
 const rows=cat=>active.filter(o=>o.category===cat);
 const prev=Array.isArray(item.details?.customization)?item.details.customization:[];
 const [single,setSingle]=useState(()=>{const s={};prev.forEach(c=>{if(SINGLE_GROUPS.includes(c.category))s[c.category]=c.id;});return s;});
 const [multi,setMulti]=useState(()=>{const m={};prev.forEach(c=>{if(c.category==='Add-ons'||c.category==='Flower Category')(m[c.category]=m[c.category]||[]).push(c.id);});return m;});
 // Flower category choices are sold per stem / per piece, so every choice in
 // that group carries its own quantity. Missing entry = quantity 1.
 const [optQty,setOptQty]=useState(()=>{const q={};prev.forEach(c=>{const n=Number(c.qty);if(n>0)q[c.id]=n;});return q;});
 const [boboColors,setBoboColors]=useState(()=>Array.isArray(item.details?.boboColors)?item.details.boboColors:[]);
 const [foilMessage,setFoilMessage]=useState(item.details?.foilMessage||'');
 const groups=mode==='wedding'
  ?[{cat:'Bouquet Style',required:true,note:'Choose one style for your wedding bouquet.'},{cat:'Flower Category',multi:true,required:true,note:'Choose one or more — each choice is priced per stem or piece, set the quantity with − / +.'}]
  :mode==='big'
  ?[{cat:'Flower Category',multi:true,note:'Choose one or more — each choice is priced per stem or piece, set the quantity with − / +.'},{cat:'Wrapper'},{cat:'Ribbon'},{cat:'Add-ons',multi:true}]
  :[{cat:'Flower Color'},{cat:'Wrapper'},{cat:'Ribbon'},{cat:'Add-ons',multi:true}];
 const isMulti=cat=>groups.some(g=>g.cat===cat&&g.multi);
 const ids=cat=>isMulti(cat)?(multi[cat]||[]):(single[cat]?[single[cat]]:[]);
 const hasQty=cat=>cat==='Flower Category';
 const qtyOf=(cat,id)=>hasQty(cat)&&ids(cat).includes(id)?Math.max(1,Number(optQty[id])||1):0;
 const chosen=groups.flatMap(g=>ids(g.cat).map(id=>{const o=rows(g.cat).find(x=>x.id===id);if(!o)return null;return hasQty(g.cat)?{...o,qty:qtyOf(g.cat,id)}:o;}).filter(Boolean));
 const base=Number(item.details?.base_price!==undefined?item.details.base_price:item.unit_price);
 const total=base+chosen.reduce((s,o)=>s+Number(o.price||0)*(Number(o.qty)||1),0);
 const addonNames=chosen.filter(o=>o.category==='Add-ons').map(o=>o.name||'');
 const hasBobo=addonNames.some(n=>/bobo/i.test(n));
 const hasFoil=addonNames.some(n=>/foil/i.test(n));
 const toggle=(cat,id)=>{if(isMulti(cat))setMulti(m=>{const cur=m[cat]||[];return {...m,[cat]:cur.includes(id)?cur.filter(x=>x!==id):[...cur,id]};});else setSingle(s=>({...s,[cat]:s[cat]===id?undefined:id}));};
 // Quantity stepper for the flower category options: + selects the option when
 // it is not chosen yet, - removes it once it reaches zero.
 const step=(cat,id,delta)=>{if(!hasQty(cat))return;const on=ids(cat).includes(id);
  if(delta>0){
   if(!on){toggle(cat,id);setOptQty(q=>({...q,[id]:Number(q[id])>0?q[id]:1}));}
   else setOptQty(q=>({...q,[id]:Math.min(99,(Number(q[id])||1)+1)}));
  }else{
   if(!on)return;const next=(Number(optQty[id])||1)-1;
   if(next<1){setOptQty(q=>{const rest={...q};delete rest[id];return rest;});toggle(cat,id);}
   else setOptQty(q=>({...q,[id]:next}));
  }};
 const missing=groups.filter(g=>g.required&&!ids(g.cat).length).map(g=>g.cat);
 const blocked=missing.length>0||(hasFoil&&!foilMessage.trim());
 const save=()=>{if(blocked)return;onSave({unit_price:total,details:{...(item.details||{}),size,base_price:base,customization:chosen.map(o=>({category:o.category,id:o.id,name:o.name,price:Number(o.price||0),qty:Number(o.qty)||1})),boboColors:hasBobo?boboColors:[],foilMessage:hasFoil?foilMessage.trim():''}});};
 const groupLabel=cat=>OPTION_GROUP_LABELS[cat]||cat;
 return <Modal wide title={'Customize order · '+item.name} close={onClose}>
  <div className="custom-layout">
   <div className="custom-options">
    <p className="muted">Customizing the <b>{size||'selected'}</b> bouquet for the <b>{category||'selected'}</b> occasion. Choose as many details as you like.</p>
    {groups.map(g=>{
     const list=rows(g.cat);
     const chips=['Flower Color','Wrapper','Ribbon','Bouquet Style'].includes(g.cat);
     return <div className="custom-group" key={g.cat}>
      <h3>{groupLabel(g.cat)}{g.required&&<em className="req-tag">Required</em>}</h3>
      {g.note&&<p>{g.note}</p>}
      {list.length?(chips
       ?<div className="chip-grid">{list.map(o=>{const on=ids(g.cat).includes(o.id);return <button type="button" key={o.id} className={'chip'+(on?' on':'')} onClick={()=>toggle(g.cat,o.id)}>{o.name}</button>;})}</div>
       :<div className="option-list">{list.map(o=>{
         const on=ids(g.cat).includes(o.id);
         const out=o.is_in_stock===false;
         const qty=hasQty(g.cat)?(on?qtyOf(g.cat,o.id):0):0;
         const line=<><span className="radio-dot">{on&&<i/>}</span><span className="grow"><b>{o.name}</b>{o.description&&<small>{o.description}</small>}</span>
          {hasQty(g.cat)&&<span className="qty-control opt-qty" onClick={e=>e.stopPropagation()}>
            <button type="button" aria-label={'One less '+o.name} disabled={!on} onClick={()=>step(g.cat,o.id,-1)}><Minus size={11}/></button>
            <b>{qty}</b>
            <button type="button" aria-label={'One more '+o.name} onClick={()=>step(g.cat,o.id,1)}><Plus size={11}/></button>
          </span>}
          {out?<em className="stock-tag">Out of stock</em>:<strong>{Number(o.price)>0?money(qty>1?Number(o.price)*qty:Number(o.price)):'Included'}</strong>}</>;
         const cls='option-choice'+(on?' active':'')+(out?' out':'')+(hasQty(g.cat)?' has-qty':'');
         return hasQty(g.cat)
          ?<div key={o.id} className={cls} role="button" tabIndex={out?-1:0} aria-disabled={out||undefined} aria-pressed={on} onClick={out?undefined:()=>toggle(g.cat,o.id)} onKeyDown={out?undefined:e=>{if(e.target!==e.currentTarget)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle(g.cat,o.id);}}}>{line}</div>
          :<button type="button" key={o.id} className={cls} disabled={out} onClick={()=>toggle(g.cat,o.id)}>{line}</button>;
       })}</div>)
      :<small className="muted">No options available yet.</small>}
     </div>;
    })}
    {hasBobo&&<div className="addon-extra"><b>Colors of the small balloons inside the bobo balloon</b><div className="chip-grid">{FLOWER_COLORS.map(c=>{const on=boboColors.includes(c);return <button type="button" key={c} className={'chip'+(on?' on':'')} onClick={()=>setBoboColors(v=>v.includes(c)?v.filter(x=>x!==c):[...v,c])}>{c}</button>;})}</div>{!boboColors.length&&<small className="field-error">Pick at least one color.</small>}</div>}
    {hasFoil&&<div className="addon-extra"><b>Message on the foil balloon</b><textarea rows="2" maxLength={120} value={foilMessage} onChange={e=>setFoilMessage(e.target.value)} placeholder="Type the text for the foil balloon..."/><small className="muted">{foilMessage.length}/120 · required</small></div>}
   </div>
   <aside className="custom-summary">
    <p><b>Price summary</b></p>
    <div className="summary-lines">
     <div><span>Bouquet base price</span><b>{money(base)}</b></div>
     {chosen.map(o=><div key={o.id}><span>{o.name}{Number(o.qty)>1?` × ${o.qty}`:''}</span><b>{Number(o.price)>0?money(Number(o.price)*(Number(o.qty)||1)):'Included'}</b></div>)}
    </div>
    <div className="total-line"><span>Item total</span><b>{money(total)}</b></div>
    <button className="btn btn-green w-100 mt-3" disabled={blocked} onClick={save}>Save customization <ArrowRight size={16}/></button>
    {missing.length>0&&<small className="field-error d-block mt-2">Please choose: {missing.map(groupLabel).join(', ')}.</small>}
    {hasFoil&&!foilMessage.trim()&&<small className="field-error d-block mt-2">Please type the foil balloon message.</small>}
    <small className="muted d-block mt-2">Final details and availability are subject to owner approval.</small>
   </aside>
  </div>
 </Modal>;
}

// Product name is never typed: it is built from two dropdowns as "Color - Size".
function ProductNameFields({name}){
 const parsed=parseProductName(name);
 const legacy=Boolean(name&&!parsed);
 return <>
  <label className="field"><span>Flower color</span><select className="form-select" name="color" defaultValue={parsed?parsed.color:legacy?'':FLOWER_COLORS[0]}>{legacy&&<option value="">— unchanged —</option>}{FLOWER_COLORS.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
  <label className="field"><span>Size</span><select className="form-select" name="size" defaultValue={parsed?parsed.size:legacy?'':SIZES[0].value}>{legacy&&<option value="">— unchanged —</option>}{SIZES.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select></label>
  <p className="muted hint">The product name is saved as “Flower color - Size”, for example <b>Red - Big Bouquet</b>.</p>
 </>;
}

function SummaryPage({cart,total,updateQty,updateCartItem,remove,submitOrder,accepting,setPage,options}){
 const [fulfillment,setFulfillment]=useState('pickup');
 const [customizing,setCustomizing]=useState(null);
 const [showTerms,setShowTerms]=useState(false);
 const customItem=customizing?cart.find(x=>x.key===customizing):null;
 const recap=item=>{const d=item.details||{};const parts=(Array.isArray(d.customization)?d.customization:[]).map(x=>Number(x.qty)>1?x.name+' × '+x.qty:x.name);if(Array.isArray(d.boboColors)&&d.boboColors.length)parts.push('Bobo colors: '+d.boboColors.join(', '));if(d.foilMessage)parts.push('Foil message: “'+d.foilMessage+'”');return parts.join(' · ');};
 return <section className="container page-section">
  <div className="page-title"><h1>Order summary.</h1></div>
  {!cart.length
  ?<div className="empty-state"><ShoppingBag size={34}/><h3>Your order is waiting for flowers.</h3><button className="btn btn-green" onClick={()=>setPage('catalog')}>Browse bouquets</button></div>
  :<div className="summary-layout">
   <div className="summary-list">
    {cart.map(item=>{const text=recap(item);return <div className="summary-item" key={item.key}>
     <div className="item-thumb">{item.image_url?<img src={item.image_url} alt={item.name}/>:<Flower2 size={25}/>}</div>
     <div className="grow">
      <b>{item.name}</b>
      <small>{item.type==='custom'?'Customized arrangement':[item.details?.category,item.details?.size].filter(Boolean).join(' · ')}</small>
      {text&&<small className="item-custom">{text}</small>}
      {item.cardMessage&&<small>Card message: “{item.cardMessage}”</small>}
      <strong>{money(item.unit_price)}</strong>
     </div>
     <div className="item-controls">
      <div className="qty-control"><button onClick={()=>updateQty(item.key,-1)}><Minus size={13}/></button><b>{item.quantity}</b><button onClick={()=>updateQty(item.key,1)}><Plus size={13}/></button></div>
      <button className="customize-btn" onClick={()=>setCustomizing(item.key)}><SlidersHorizontal size={13}/> Customize order</button>
     </div>
     <button className="icon-btn danger" onClick={()=>remove(item.key)}><Trash2 size={16}/></button>
    </div>;})}
   </div>
   <aside className="checkout-card">
    <h3>Order total</h3>
    <div className="total-line"><span>Subtotal</span><b>{money(total)}</b></div>
    <div className="total-line"><span>Final total</span><b>{money(total)}</b></div>
    <form onSubmit={submitOrder}>
     <label className="field-label">How will you receive your order?</label>
     <div className="fulfillment">
      <label className={fulfillment==='pickup'?'on':''}><input type="radio" name="fulfillment" value="pickup" checked={fulfillment==='pickup'} onChange={()=>setFulfillment('pickup')}/> Pickup at the shop</label>
      <label className={fulfillment==='delivery'?'on':''}><input type="radio" name="fulfillment" value="delivery" checked={fulfillment==='delivery'} onChange={()=>setFulfillment('delivery')}/> Delivery</label>
     </div>
     {fulfillment==='delivery'&&<>
      <label className="field-label">Delivery address &amp; personal details</label>
      <textarea name="delivery_address" className="form-control" rows="3" required placeholder="House no., street, barangay, landmark, recipient name and contact number..."/>
      <label className="checkline terms-check"><input type="checkbox" name="delivery_terms" required/> I read and agree to <button type="button" className="terms-link" onClick={()=>setShowTerms(true)}>terms and conditions</button></label>
     </>}
     <label className="field-label">Additional notes</label>
     <textarea name="note" className="form-control" rows="3" placeholder="Share any details the owner should know..."/>
     <button className="btn btn-green w-100 mt-3" disabled={!accepting}>Submit order for approval <ArrowRight size={16}/></button>
    </form>
    <small className="muted d-block mt-3">No online payment is collected. The owner reviews each request and arranges payment directly after approval. A wedding budget is not a confirmed price.</small>
   </aside>
  </div>}
  {customItem&&<CustomizeOrderModal item={customItem} options={options} onClose={()=>setCustomizing(null)} onSave={patch=>{updateCartItem(customItem.key,patch);setCustomizing(null);}}/>}
  {showTerms&&<TermsModal title="Delivery Terms and Conditions" intro="These terms apply only when your order is delivered to your address. By ticking the box at checkout you accept them, together with the general Terms and Conditions you agreed to when you created your account." sections={TERMS_DELIVERY} onClose={()=>setShowTerms(false)}/>}
 </section>;
}
function OrdersPage({orders,notifications,markRead, markAll, settings,openChat}){return <section className="container page-section"><div className="page-title"><h1>My orders.</h1></div><NotificationList notifications={notifications} markRead={markRead} markAll={markAll}/><div className="orders-table-wrap"><h3>Order history</h3>{orders.length?<div className="table-responsive"><table className="table align-middle"><thead><tr><th>Order</th><th>Date</th><th>Type</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td><b>#{o.id.slice(0,8).toUpperCase()}</b></td><td>{new Date(o.created_at).toLocaleDateString()}</td><td>{orderType(o.order_type)}</td><td><b>{money(o.total_amount)}</b></td><td><span className={`status ${o.status}`}>{o.status}</span></td><td className="text-end">{CHAT_STATUSES.includes(o.status)&&<button className="btn btn-outline-green btn-sm" onClick={()=>openChat(o)}>Chat</button>}</td></tr>)}</tbody></table></div>:<div className="empty-state compact"><ClipboardList size={30}/><h3>No orders yet</h3><p>Your submitted orders will appear here.</p></div>}</div><div className="contact-strip"><b>Approved orders</b><p>Contact details appear in your notification once an order is approved.</p><p>{settings.address}</p></div></section>}

// ---------------------------------------------------------------------
// Admin workspace — the owner's point of view. Every admin page renders
// inside AdminShell so navigation, spacing and styling stay consistent.
// ---------------------------------------------------------------------
function AdminShell({page,setPage,pending,inboxUnread,settings,children}){
 const items=[
  {key:'admin',label:'Dashboard',Icon:LayoutDashboard},
  {key:'admin-orders',label:'Orders',Icon:ClipboardList,badge:pending},
  {key:'inbox',label:'Customer inbox',Icon:MessageCircle,badge:inboxUnread},
  {key:'customers',label:'Customers',Icon:UserRound},
  {key:'products',label:'Bouquet products',Icon:Package},
  {key:'options',label:'Customization options',Icon:SlidersHorizontal},
  {key:'faqs',label:'Chatbox FAQs',Icon:MessageCircle},
  {key:'settings',label:'Shop settings',Icon:Settings}
 ];
 return <div className="admin-layout">
  <aside className="admin-sidebar">
   <div className="admin-side-head"><b>Shop management</b></div>
   <nav className="admin-side-nav">
    {items.map(({key,label,Icon,badge})=><button key={key} className={`side-link ${page===key?'active':''}`} onClick={()=>setPage(key)}><Icon size={16}/><span>{label}</span>{badge>0&&<em className="side-badge">{badge}</em>}</button>)}
   </nav>
   <div className="admin-side-foot">
    <div className={`side-availability ${settings.accepting_orders?'open':'closed'}`}><i/>{settings.accepting_orders?'Accepting orders':'Orders paused'}</div>
    <button className="side-link" onClick={()=>setPage('home')}><ArrowRight size={16}/><span>View storefront</span></button>
   </div>
  </aside>
  <div className="admin-content">{children}</div>
 </div>;
}

// ---------------------------------------------------------------------
// Sales & Orders statistics (Admin Dashboard)
// "Sales" = approved, preparing and completed orders. "Orders" = every request.
// ---------------------------------------------------------------------
const SALE_STATUSES=['approved','preparing','completed'];
function buildSeries(orders,range){
 const now=new Date();const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
 const buckets=[];
 if(range==='today'){
  for(let h=0;h<24;h++){const s=new Date(y,m,d,h).getTime();buckets.push({start:s,end:s+3600000,label:h===0?'12am':h<12?h+'am':h===12?'12pm':(h-12)+'pm',full:(h===0?12:h>12?h-12:h)+(h<12?' AM':' PM')+' today'});}
 }else{
  const n=range==='weekly'?7:30;
  for(let i=n-1;i>=0;i--){const s=new Date(y,m,d-i);const e=new Date(y,m,d-i+1);buckets.push({start:s.getTime(),end:e.getTime(),label:range==='weekly'?s.toLocaleDateString('en-PH',{weekday:'short'}):s.toLocaleDateString('en-PH',{month:'short',day:'numeric'}),full:s.toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric'})});}
 }
 buckets.forEach(b=>{b.sales=0;b.orders=0;});
 orders.forEach(o=>{const t=new Date(o.created_at).getTime();const b=buckets.find(x=>t>=x.start&&t<x.end);if(!b)return;b.orders+=1;if(SALE_STATUSES.includes(o.status))b.sales+=Number(o.total_amount||0);});
 return buckets;
}
function niceMax(v){if(v<=0)return 1000;const p=Math.pow(10,Math.floor(Math.log10(v)));const n=v/p;return (n<=1?1:n<=2?2:n<=5?5:10)*p;}
function pesoShort(v){if(v>=1000){const k=(v/1000).toFixed(2).replace(/0+$/,'').replace(/\.$/,'');return '₱'+k+'k';}return '₱'+Math.round(v);}

function SalesStats({orders,setPage}){
 const [range,setRange]=useState('weekly');
 const [hover,setHover]=useState(null);
 const totalSales=orders.filter(o=>SALE_STATUSES.includes(o.status)).reduce((s,o)=>s+Number(o.total_amount||0),0);
 const pending=orders.filter(o=>o.status==='pending').length;
 const completed=orders.filter(o=>o.status==='completed').length;
 const startToday=new Date();startToday.setHours(0,0,0,0);
 const todayCount=orders.filter(o=>new Date(o.created_at)>=startToday).length;
 const rate=orders.length?Math.round(completed/orders.length*100):0;

 const series=useMemo(()=>buildSeries(orders,range),[orders,range]);
 const n=series.length;
 const W=720,H=270,L=58,R=44,T=14,B=30,pw=W-L-R,ph=H-T-B;
 const maxS=niceMax(Math.max(0,...series.map(b=>b.sales)));
 const maxO=Math.max(4,Math.ceil(Math.max(0,...series.map(b=>b.orders))/4)*4);
 const slot=pw/n,bw=Math.min(28,slot*0.56);
 const xc=i=>L+slot*(i+0.5);
 const yS=v=>T+ph-(v/maxS)*ph;
 const yO=v=>T+ph-(v/maxO)*ph;
 const pts=series.map((b,i)=>xc(i).toFixed(1)+','+yO(b.orders).toFixed(1)).join(' ');
 const every=range==='today'?3:range==='monthly'?5:1;
 const ticks=[0,1,2,3,4];
 const rangeSales=series.reduce((s,b)=>s+b.sales,0);
 const rangeOrders=series.reduce((s,b)=>s+b.orders,0);
 const cur=hover!==null?series[hover]:null;
 const titles={today:'Today',weekly:'Last 7 days',monthly:'Last 30 days'};

 return <>
  <div className="kpi-grid">
   <div className="kpi-card"><span className="kpi-label">Total sales</span><b className="kpi-value">{money(totalSales)}</b><small className="kpi-note">Approved, preparing &amp; completed</small></div>
   <div className="kpi-card"><span className="kpi-label">Total orders</span><b className="kpi-value">{orders.length}</b><small className="kpi-note">{todayCount} received today</small></div>
   <button
  className="kpi-card kpi-link"
  onClick={() => setPage('admin-orders')}
  style={{
    cursor: 'pointer',
    transition: 'border-color 0.2s ease',
  }}
  onMouseEnter={(e) => {
    e.currentTarget.style.borderColor = 'currentColor';
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.borderColor = '';
  }}
>
  <span className="kpi-label">
    Pending approvals{pending > 0 && <i className="kpi-dot" />}
  </span>
  <b className="kpi-value">{pending}</b>
  <small className="kpi-note">
    {pending > 0 ? 'Awaiting your review' : 'All caught up'}
  </small>
</button>

   <div className="kpi-card"><span className="kpi-label">Completed orders</span><b className="kpi-value">{completed}</b><small className="kpi-note">{rate}% of all orders</small></div>
  </div>

  <div className="admin-panel sales-panel">
   <div className="sales-head">
    <div className="sales-readout">
     <h3>Sales &amp; orders overview</h3>
     <b>{cur?money(cur.sales):money(rangeSales)}<span> · {cur?cur.orders:rangeOrders} {(cur?cur.orders:rangeOrders)===1?'order':'orders'}</span></b>
     <small>{cur?cur.full:titles[range]}</small>
    </div>
    <div className="filter-pills">{[['today','Today'],['weekly','Weekly'],['monthly','Monthly']].map(([k,l])=><button key={k} className={range===k?'selected':''} onClick={()=>{setRange(k);setHover(null);}}>{l}</button>)}</div>
   </div>
   <div className="sales-chart-wrap">
    <svg className="sales-svg" viewBox={'0 0 '+W+' '+H} role="img" aria-label="Sales and orders overview chart">
     <g className="sales-grid">{ticks.map(t=><line key={t} x1={L} x2={W-R} y1={T+ph-ph*t/4} y2={T+ph-ph*t/4}/>)}</g>
     <g className="sales-axis">
      {ticks.map(t=><text key={'l'+t} x={L-8} y={T+ph-ph*t/4+4} textAnchor="end">{pesoShort(maxS*t/4)}</text>)}
      {ticks.map(t=><text key={'r'+t} x={W-R+8} y={T+ph-ph*t/4+4} textAnchor="start">{maxO*t/4}</text>)}
      {series.map((b,i)=>((n-1-i)%every===0)&&<text key={'x'+i} x={xc(i)} y={H-8} textAnchor="middle">{b.label}</text>)}
     </g>
     {series.map((b,i)=><rect key={'b'+i} className={'sales-bar'+(hover!==null&&hover!==i?' dim':'')} x={xc(i)-bw/2} y={yS(b.sales)} width={bw} height={Math.max(b.sales>0?2:0,T+ph-yS(b.sales))}/>)}
     <polyline className="orders-line" points={pts}/>
     {series.map((b,i)=>b.orders>0&&<circle key={'d'+i} className="orders-dot" cx={xc(i)} cy={yO(b.orders)} r={hover===i?4.5:3}/>)}
     {series.map((b,i)=><rect key={'h'+i} x={L+slot*i} y={T} width={slot} height={ph} fill="transparent" onMouseEnter={()=>setHover(i)} onMouseLeave={()=>setHover(null)} onClick={()=>setHover(i)}/>)}
     {rangeOrders===0&&<text className="sales-empty" x={L+pw/2} y={T+ph/2} textAnchor="middle">No orders in this period</text>}
    </svg>
   </div>
   <div className="sales-legend"><span><i className="swatch bar"/>Sales (₱)</span><span><i className="swatch line"/>Orders</span></div>
  </div>
 </>;
}

function AdminDashboard({profile,products,orders,options,faqs,settings,pending,setAvailability,setSelectedOrder,setPage,refresh}){
 const approved=orders.filter(o=>['approved','preparing','completed'].includes(o.status)).length;
 const value=orders.reduce((sum,o)=>sum+Number(o.total_amount||0),0);
 return <>
  <div className="admin-heading">
   <div><h1>Good day{profile?.full_name?`, ${profile.full_name.split(' ')[0]}`:''}.</h1></div>
   <div className="admin-heading-actions">
    <button className="btn btn-outline-green" onClick={()=>setPage('settings')}><Settings size={15}/> Shop settings</button>
    <button className="btn btn-green" onClick={refresh}><RefreshCw size={15}/> Refresh data</button>
   </div>
  </div>
  <SalesStats orders={orders} setPage={setPage}/>
  <div className="admin-grid">
   <div className="admin-panel">
    <div className="panel-heading"><div><h3>Recent orders</h3></div><button className="text-link" onClick={()=>setPage('admin-orders')}>View all <ArrowRight size={14}/></button></div>
    {orders.slice(0,6).map(o=><div className="manage-row" key={o.id}><div className="grow"><b>Order #{o.id.slice(0,8).toUpperCase()}</b><small>{o.customer?.full_name||'Customer'} · {new Date(o.created_at).toLocaleDateString()} · {orderType(o.order_type)}</small></div><b>{money(o.total_amount)}</b><span className={`status ${o.status}`}>{o.status}</span><button className="btn btn-outline-green btn-sm" onClick={()=>setSelectedOrder(o)}>Review</button></div>)}
    {!orders.length&&<div className="empty-state compact"><ClipboardList size={26}/><h3>No orders yet</h3><p>Customer requests will appear here for review.</p></div>}
   </div>
   <div className="admin-panel availability-panel">
    <h3>Order availability</h3>
    <div className={`availability-large ${settings.accepting_orders?'open':'closed'}`}><i/>{settings.accepting_orders?'Accepting orders':'Not accepting orders'}</div>
    <button className={`btn ${settings.accepting_orders?'btn-outline-danger':'btn-green'} w-100`} onClick={()=>setAvailability(!settings.accepting_orders)}>{settings.accepting_orders?'Pause new orders':'Accept new orders'}</button>
    
   </div>
  </div>
  <div className="quick-admin">
   <AdminTile icon={Package} title="Bouquet products" detail={`${products.length} products`} onClick={()=>setPage('products')}/>
   <AdminTile icon={SlidersHorizontal} title="Customization options" detail={`${options.length} options`} onClick={()=>setPage('options')}/>
   <AdminTile icon={MessageCircle} title="Chatbox FAQs" detail={`${faqs.length} questions`} onClick={()=>setPage('faqs')}/>
  </div>
 </>;
}

function AdminOrders({orders,setSelectedOrder,clearPending}){
 const [filter,setFilter]=useState('pending');
 const [q,setQ]=useState('');
 const tabs=[['pending','Pending'],['approved','Approved'],['preparing','Preparing'],['completed','Completed'],['disapproved','Disapproved'],['cancelled','Cancelled'],['all','All orders']];
 const term=q.trim().toLowerCase();
 const list=orders.filter(o=>(filter==='all'||o.status===filter)&&(!term||`${o.id} ${o.customer?.full_name||''} ${o.customer_note||''}`.toLowerCase().includes(term)));
 return <>
  <div className="admin-heading"><div><h1>Orders</h1></div>{orders.some(o=>o.status==='pending')&&<button className="btn btn-outline-danger" onClick={clearPending}><Trash2 size={16}/> Clear pending orders ({orders.filter(o=>o.status==='pending').length})</button>}</div>
  <div className="admin-panel">
   <div className="admin-toolbar">
    <PillCarousel>{tabs.map(([key,label])=><button key={key} className={filter===key?'selected':''} onClick={e=>{setFilter(key);e.currentTarget.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});}}>{label}<span className="pill-count">{key==='all'?orders.length:orders.filter(o=>o.status===key).length}</span></button>)}</PillCarousel>
    <label className="search-box"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search order or customer"/></label>
   </div>
   {list.length?<div className="table-responsive"><table className="table align-middle"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Type</th><th>Total</th><th>Status</th><th></th></tr></thead><tbody>{list.map(o=><tr key={o.id}><td><b>#{o.id.slice(0,8).toUpperCase()}</b></td><td>{o.customer?.full_name||'Customer'}{o.customer?.mobile_number&&<small className="d-block muted">{o.customer.mobile_number}</small>}{safeUrl(o.customer?.facebook_url)&&<a className="d-block muted" href={safeUrl(o.customer?.facebook_url)} target="_blank" rel="noreferrer">Facebook profile</a>}</td><td>{new Date(o.created_at).toLocaleDateString()}</td><td>{orderType(o.order_type)}</td><td><b>{money(o.total_amount)}</b></td><td><span className={`status ${o.status}`}>{o.status}</span></td><td className="text-end"><button className="btn btn-outline-green btn-sm" onClick={()=>setSelectedOrder(o)}>{o.status==='pending'?'Review':'View'}</button></td></tr>)}</tbody></table></div>
   :<div className="empty-state compact"><ClipboardList size={28}/><h3>No {filter==='all'?'':`${filter} `}orders</h3><p>{term?'No orders match your search.':'Orders appear here as customers submit them.'}</p></div>}
  </div>
 </>;
}

// function CustomersAdmin({customers,deleteCustomer}){
//  const [q,setQ]=useState('');
//  const term=q.trim().toLowerCase();
//  const list=customers.filter(c=>!term||`${c.full_name||''} ${c.mobile_number||''} ${c.facebook_url||''}`.toLowerCase().includes(term));
//  return <>
//   <div className="admin-heading"><div><h1>Customers</h1></div></div>
//   <div className="admin-panel">
//    <div className="admin-toolbar"><span className="filter-static">{customers.length} registered {customers.length===1?'account':'accounts'}</span><label className="search-box"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search customers"/></label></div>
//    {list.length?<div className="table-responsive"><table className="table align-middle"><thead><tr><th>Customer</th><th>Mobile</th><th>Facebook</th><th>Role</th><th>Joined</th><th></th></tr></thead><tbody>{list.map(c=><tr key={c.id}><td><b>{c.full_name||'Unnamed customer'}</b></td><td>{c.mobile_number||'—'}</td><td>{safeUrl(c.facebook_url)?<a className="text-link" href={safeUrl(c.facebook_url)} target="_blank" rel="noreferrer">Open profile</a>:<span className="muted">Not provided</span>}</td><td><span className={`status ${c.role==='admin'?'admin':'customer'}`}>{c.role==='admin'?'Admin':'Customer'}</span></td><td>{new Date(c.created_at).toLocaleDateString()}</td><td className="text-end">{c.role!=='admin'&&<button className="icon-btn danger" onClick={()=>deleteCustomer(c)} title="Remove customer"><Trash2 size={16}/></button>}</td></tr>)}</tbody></table></div>
//    :<div className="empty-state compact"><UserRound size={28}/><h3>No customers found</h3><p>{term?'No accounts match your search.':'Registered customers will appear here.'}</p></div>}
//   </div>
//  </>;
// }
function CustomersAdmin({customers,deleteCustomer}){
 const [q,setQ]=useState('');
 const term=q.trim().toLowerCase();
 const shoppers=customers.filter(c=>c.role!=='admin');
 const list=shoppers.filter(c=>!term||(String(c.full_name||'')+' '+String(c.mobile_number||'')+' '+String(c.facebook_url||'')).toLowerCase().includes(term));
 return <>
  <div className="admin-heading"><div><h1>Customers</h1></div></div>
  <div className="admin-panel">
   <div className="admin-toolbar"><span className="filter-static">{shoppers.length} registered {shoppers.length===1?'account':'accounts'}</span><label className="search-box"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search customers"/></label></div>
   {list.length?<div className="table-responsive"><table className="table align-middle"><thead><tr><th>Customer</th><th>Mobile</th><th>Facebook</th><th>Role</th><th>Joined</th><th></th></tr></thead><tbody>{list.map(c=><tr key={c.id}><td><b>{c.full_name||'Unnamed customer'}</b></td><td>{c.mobile_number||'—'}</td><td>{safeUrl(c.facebook_url)?<a className="text-link" href={safeUrl(c.facebook_url)} target="_blank" rel="noreferrer">Open profile</a>:<span className="muted">Not provided</span>}</td><td><span className="status customer">Customer</span></td><td>{new Date(c.created_at).toLocaleDateString()}</td><td className="text-end"><button className="btn btn-outline-danger btn-sm" onClick={()=>deleteCustomer(c)} title="Remove customer"><Trash2 size={14}/> Remove</button></td></tr>)}</tbody></table></div>
   :<div className="empty-state compact"><UserRound size={28}/><h3>No customers found</h3><p>{term?'No accounts match your search.':'Registered customers will appear here.'}</p></div>}
  </div>
 </>;
}

function ProductsAdmin({products,setEditProduct,deleteProduct}){
 const [q,setQ]=useState('');
 const term=q.trim().toLowerCase();
 const list=products.filter(p=>!term||`${p.name} ${p.category} ${p.description||''}`.toLowerCase().includes(term));
 const available=products.filter(p=>p.is_available!==false).length;
 return <>
  <div className="admin-heading"><div><h1>Bouquet products</h1></div><button className="btn btn-green" onClick={()=>setEditProduct({})}><Plus size={16}/> Add bouquet</button></div>
  <div className="admin-panel">
   <div className="admin-toolbar"><span className="filter-static">{available} available · {products.length-available} hidden</span><label className="search-box"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search bouquets"/></label></div>
   {list.length?list.map(p=><div className="manage-row" key={p.id}><img src={p.image_url||'https://images.unsplash.com/photo-1494972308805-463bc619d34e?w=120'} alt={p.name}/><div className="grow"><b>{p.name}</b><small>{p.category} · {money(p.price)}</small></div><span className={`status ${p.is_available!==false?'approved':'disapproved'}`}>{p.is_available!==false?'Available':'Unavailable'}</span><button className="btn btn-outline-green btn-sm" onClick={()=>setEditProduct(p)}>Edit</button><button className="icon-btn danger" onClick={()=>deleteProduct(p.id)} title="Delete bouquet"><Trash2 size={16}/></button></div>):<div className="empty-state compact"><Package size={28}/><h3>No bouquets found</h3><p>{term?'No products match your search.':'Add your first bouquet to get started.'}</p></div>}
  </div>
 </>;
}

function OptionsAdmin({options,setEditOption,deleteOption}){
 const [cat,setCat]=useState('All');
 const [q,setQ]=useState('');
 const cats=['All',...OPTION_CATEGORIES,'Dried Flowers'];
 const term=q.trim().toLowerCase();
 const list=options.filter(o=>(cat==='All'||o.category===cat)&&(!term||`${o.name} ${o.description||''}`.toLowerCase().includes(term)));
 const activeCount=options.filter(o=>o.is_active!==false).length;
 return <>
  <div className="admin-heading"><div><h1>Customization options</h1></div><button className="btn btn-green" onClick={()=>setEditOption({})}><Plus size={16}/> Add option</button></div>
  <div className="admin-panel">
   <div className="admin-toolbar">
    <div className="filter-pills">{cats.map(c=><button key={c} className={cat===c?'selected':''} onClick={()=>setCat(c)}>{c}</button>)}</div>
    <label className="search-box"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search options"/></label>
   </div>
   <div className="admin-count"><span className="muted">{options.length} options · {activeCount} active</span></div>
   {list.length?list.map(o=><div className="manage-row" key={o.id}><div className="grow"><b>{o.name}</b><small>{o.category} · {o.description||'No description'}</small></div><b>{money(o.price)}</b><span className={`status ${o.is_active!==false?'approved':'disapproved'}`}>{o.is_active!==false?'Active':'Hidden'}</span><button className="btn btn-outline-green btn-sm" onClick={()=>setEditOption(o)}>Edit</button><button className="icon-btn danger" onClick={()=>deleteOption(o.id)} title="Delete option"><Trash2 size={16}/></button></div>):<div className="empty-state compact"><SlidersHorizontal size={28}/><h3>No options found</h3><p>{term||cat!=='All'?'No options match your filters.':'Add your first customization option.'}</p></div>}
  </div>
 </>;
}

function FaqsAdmin({faqs,setEditFaq,deleteFaq}){
 const [q,setQ]=useState('');
 const term=q.trim().toLowerCase();
 const list=faqs.filter(f=>!term||`${f.question} ${f.answer} ${f.category}`.toLowerCase().includes(term));
 const activeCount=faqs.filter(f=>f.is_active!==false).length;
 return <>
  <div className="admin-heading"><div><h1>Chatbox FAQs</h1></div><button className="btn btn-green" onClick={()=>setEditFaq({})}><Plus size={16}/> Add FAQ</button></div>
  <div className="admin-panel">
   <div className="admin-toolbar"><span className="filter-static">{activeCount} active · {faqs.length-activeCount} hidden</span><label className="search-box"><Search size={16}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search questions"/></label></div>
   {list.length?list.map(f=><div className="manage-row" key={f.id}><div className="grow"><b>{f.question}</b><small>{f.category} · {f.answer}</small></div><span className={`status ${f.is_active!==false?'approved':'disapproved'}`}>{f.is_active!==false?'Active':'Hidden'}</span><button className="btn btn-outline-green btn-sm" onClick={()=>setEditFaq(f)}>Edit</button><button className="icon-btn danger" onClick={()=>deleteFaq(f.id)} title="Delete question"><Trash2 size={16}/></button></div>):<div className="empty-state compact"><MessageCircle size={28}/><h3>No questions found</h3><p>{term?'No FAQs match your search.':'Add your first question for the chat assistant.'}</p></div>}
  </div>
 </>;
}

function ShopSettingsPage({settings,setAvailability,saveSettings}){
 return <>
  <div className="admin-heading"><div><h1>Shop settings</h1></div></div>
  <div className="admin-grid">
   <form className="admin-panel" onSubmit={saveSettings}>
    <div className="panel-heading"><div><h3>Store details</h3></div></div>
    <div className="form-grid">
     <Field label="Shop name" name="shop_name" defaultValue={settings.shop_name||''}/>
     <Field label="Contact number" name="contact_number" defaultValue={settings.contact_number||''} placeholder="09XX XXX XXXX" pattern={PH_MOBILE} msg="Enter a valid PH mobile number, e.g. 0917 123 4567."/>
     <Field label="Facebook page link" name="facebook_url" type="url" defaultValue={settings.facebook_url||''} placeholder="https://facebook.com/your-page" wide msg="Enter a full link starting with https://"/>
     <Field label="Shop address" name="address" defaultValue={settings.address||''} wide/>
    </div>
    <div className="admin-form-actions"><button className="btn btn-green" type="submit"><Check size={16}/> Save settings</button></div>
   </form>
   <div className="admin-panel availability-panel">
    <h3>Order availability</h3>
    <div className={`availability-large ${settings.accepting_orders?'open':'closed'}`}><i/>{settings.accepting_orders?'Accepting orders':'Not accepting orders'}</div>
    <button className={`btn ${settings.accepting_orders?'btn-outline-danger':'btn-green'} w-100`} onClick={()=>setAvailability(!settings.accepting_orders)}>{settings.accepting_orders?'Pause new orders':'Accept new orders'}</button>
    
   </div>
  </div>
 </>;
}
function OrderStatusActions({order,decide}){
 const next={approved:[['preparing','Mark as preparing'],['completed','Mark as completed']],preparing:[['completed','Mark as completed']]}[order.status]||[];
 const canCancel=['pending','approved','preparing'].includes(order.status);
 if(!next.length&&!canCancel)return null;
 return <div className="d-flex gap-2 mt-4 flex-wrap">{next.map(([s,label])=><button key={s} className="btn btn-outline-green flex-fill" onClick={()=>decide(order,s)}>{label}</button>)}{canCancel&&<button className="btn btn-outline-danger flex-fill" onClick={()=>{if(confirm('Cancel this order? The customer will be notified.'))decide(order,'cancelled');}}><XCircle size={16}/> Cancel order</button>}</div>;
}
function InboxAdmin({threads,session,focus,clearFocus}){
 const [selectedId,setSelectedId]=useState(null);
 const [extra,setExtra]=useState(null);
 const [orderCtx,setOrderCtx]=useState(null);
 const [messages,setMessages]=useState([]);
 const [error,setError]=useState('');
 const selected=threads.find(t=>t.id===selectedId)||(extra&&extra.id===selectedId?extra:null);
 const del=async()=>{if(!confirm('Delete this entire conversation? This cannot be undone.'))return;const {error:e}=await supabase.rpc('delete_chat_thread',{p_thread:selectedId});if(e){setError(e.message);return;}setMessages([]);setSelectedId(null);setExtra(null);};
 const pickThread=id=>{setSelectedId(id);setOrderCtx(null);};
 useEffect(()=>{
  if(!focus)return;
  let alive=true;
  supabase.rpc('admin_open_chat',{p_customer:focus.customerId}).then(({data,error:e})=>{
   if(!alive)return;
   if(e||!data){setError(e?e.message:'Could not open the chat.');return;}
   setExtra({...data,customer:focus.customer||null});
   setSelectedId(data.id);
   setOrderCtx(focus.orderId?{id:focus.orderId}:null);
   if(clearFocus)clearFocus();
  });
  return()=>{alive=false;};
 },[focus]);
 useEffect(()=>{
  setMessages([]);setError('');
  if(!selectedId)return;
  let alive=true;
  const markRead=()=>supabase.rpc('mark_chat_read',{p_thread:selectedId}).then(()=>{});
  const ch=supabase.channel('inbox-'+selectedId).on('postgres_changes',{event:'*',schema:'public',table:'chat_messages',filter:'thread_id=eq.'+selectedId},payload=>{const p=payload;
   if(payload.eventType==='DELETE'){setMessages(prev=>prev.filter(x=>x.id!==payload.old.id));return;}
    const m=p.new;if(!alive||!m||!m.id)return;
   setMessages(prev=>mergeMsgs(prev,[m]));
   if(m.sender_role==='customer')markRead();
  }).subscribe();
  supabase.from('chat_messages').select('*').eq('thread_id',selectedId).order('created_at',{ascending:true}).limit(300).then(({data})=>{if(alive&&data)setMessages(prev=>mergeMsgs(prev,data));});
  markRead();
  return()=>{alive=false;supabase.removeChannel(ch);};
 },[selectedId]);
 const reply=async(body,file)=>{
  const {data,error:e}=await postChatMessage({threadId:selectedId,uid:session.user.id,role:'admin',body,file,orderId:orderCtx?orderCtx.id:null});
  if(e){setError(e.message);return false;}
  setError('');setMessages(prev=>mergeMsgs(prev,[data]));return true;
 };
 const like=async id=>{const {data,error:e}=await supabase.rpc('toggle_chat_like',{p_message:id});if(e){setError(e.message);return;}if(data)setMessages(prev=>mergeMsgs(prev,[data]));};
 const totalUnread=threads.reduce((s,t)=>s+(t.admin_unread||0),0);
 return <>
  <div className="admin-heading"><div><h1>Customer inbox</h1><p>Live conversations with logged-in customers.</p></div></div>
  <div className="admin-panel inbox-panel">
   <div className={'inbox'+(selected?' has-selected':'')}>
    <div className="inbox-list">
     <div className="inbox-list-head"><span className="filter-static">{threads.length} {threads.length===1?'conversation':'conversations'}{totalUnread>0?' · '+totalUnread+' unread':''}</span></div>
     {threads.length?threads.map(t=><button key={t.id} className={'thread-row'+(t.id===selectedId?' active':'')} onClick={()=>pickThread(t.id)}><div className="thread-main"><b>{(t.customer&&t.customer.full_name)||'Customer'}</b><small>{t.last_message_preview}</small></div><div className="thread-side"><span className="thread-time">{fmtWhen(t.last_message_at)}</span>{t.admin_unread>0&&<em className="side-badge">{t.admin_unread}</em>}</div></button>)
     :<div className="empty-state compact"><MessageCircle size={26}/><h3>No conversations yet</h3><p>Customer messages appear here in real time.</p></div>}
    </div>
    <div className="inbox-pane">
     {selected?<>
      <div className="inbox-head"><button className="btn btn-outline-danger btn-sm" style={{marginLeft:'auto'}} onClick={del}><Trash2 size={14}/> Delete</button><button className="text-link inbox-back" onClick={()=>setSelectedId(null)}>&larr; All chats</button><div><b>{(selected.customer&&selected.customer.full_name)||'Customer'}</b><small>{(selected.customer&&selected.customer.mobile_number)||'No mobile number'}</small></div></div>
      {orderCtx&&<div className="order-context"><span>Regarding order #{orderCtx.id.slice(0,8).toUpperCase()}</span><button type="button" onClick={()=>setOrderCtx(null)} aria-label="Clear order">✕</button></div>}
      {error&&<div className="field-error" style={{padding:'8px 16px'}}>{error}</div>}
      <MessageList messages={messages} meRole="admin" onLike={like}/>
      <MsgComposer onSend={reply} placeholder="Reply to customer..."/>
     </>:<div className="empty-state compact inbox-empty"><MessageCircle size={28}/><h3>Select a conversation</h3><p>Choose a customer on the left to read and reply.</p></div>}
    </div>
   </div>
  </div>
 </>;
}

function WeddingRequest({addToCart,accepting}){
 const [details,setDetails]=useState({date:'',guests:'',venue:'',palette:'',budget:'',requests:''});
 return <section className="container wedding-request">
  <div className="section-heading"><div><h2>Planning a wedding?</h2></div></div>
  <div className="wedding-layout">
   <form className="wedding-form" onSubmit={e=>{e.preventDefault();addToCart({key:'wedding-'+Date.now(),type:'wedding',name:'Wedding bouquet request',unit_price:0,details:{...details}});}}>
    <h3>Your celebration</h3>
    <div className="form-grid two">
     <Field label="Wedding date" type="date" required value={details.date} onChange={v=>setDetails({...details,date:v})}/>
     <Field label="Estimated guest count" value={details.guests} onChange={v=>setDetails({...details,guests:v})} placeholder="e.g. 100–150 guests"/>
     <Field label="Venue / city" value={details.venue} onChange={v=>setDetails({...details,venue:v})}/>
     <Field label="Preferred floral palette" value={details.palette} onChange={v=>setDetails({...details,palette:v})} placeholder="Ivory, sage & soft blush"/>
     <Field label="Estimated floral budget (₱)" type="number" min="0" value={details.budget} onChange={v=>setDetails({...details,budget:v})}/>
     <Field label="Preferred arrangement" value={details.requests} onChange={v=>setDetails({...details,requests:v})} placeholder="Bridal bouquet, entourage..." wide/>
    </div>
    <button className="btn btn-green mt-3" disabled={!accepting}>Add wedding request <ArrowRight size={16}/></button>
   </form>
   <aside className="wedding-note"><h3>Every love story is different.</h3><p>Your request is a starting point, not a final booking. We will review your date, flower availability, and budget before approval.</p></aside>
  </div>
 </section>;
}

function Stat({label,value,icon:Icon}){return <div className="stat-card"><span><Icon size={18}/></span><div><b>{value}</b><small>{label}</small></div></div>}
function AdminTile({icon:Icon,title,detail,onClick}){return <button className="admin-tile" onClick={onClick}><span><Icon size={20}/></span><div><b>{title}</b><small>{detail}</small></div><ArrowRight size={16}/></button>}
function PreviewForm({edit,shapes,colors,places,busy,onSave,onCancel}){
 const [file,setFile]=useState(null);
 const [url,setUrl]=useState(edit.image_url||'');
 const pickFile=e=>{const f=e.target.files&&e.target.files[0];if(!f)return;setFile(f);setUrl(URL.createObjectURL(f));};
 return <form className="form-grid" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);onSave({shape:fd.get('shape')||'',color:fd.get('color')==='Any'?'':fd.get('color'),arrangement:'',file});}}>
  <Field label="Flower shape" name="shape" options={shapes} defaultValue={edit.shape||shapes[0]||''}/>
  <Field label="Flower color" name="color" options={['Any'].concat(colors)} defaultValue={edit.color||'Any'}/>
  
  <div className="field wide"><span className="field-label">Preview image (max 5 MB)</span><label className="dropzone">{url?<img src={url} alt="Preview"/>:<span><UploadIcon size={22}/>Click to choose an image</span>}<input type="file" accept="image/*" onChange={pickFile} hidden/></label></div>
  <p className="muted hint">Pick "Any" to use the image for every color or arrangement of that shape. The most specific match is shown first.</p>
  <div className="admin-form-actions"><button className="btn btn-green" disabled={busy}>{busy?'Saving...':'Save preview'}</button><button type="button" className="btn btn-outline-green" onClick={onCancel}>Cancel</button></div>
 </form>;
}

function FlowerOptionsAdmin({options,attrs,previews,reload,setNotice}){
 const [tab,setTab]=useState('shape');
 const [edit,setEdit]=useState(null);
 const [busy,setBusy]=useState(false);
 const tabs=[['shape','Flower shape'],['color','Flower color'],['tiers','Quantity tiers'],['ribbon','Ribbon'],['previews','Preview images']];
 const singular={shape:'shape',color:'color',arrangement:'arrangement',tiers:'tier',ribbon:'ribbon option',previews:'preview image'};
 const isAttr=['shape','color','arrangement'].includes(tab);
 const attrList=k=>attrs.filter(a=>a.kind===k).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const optList=cat=>options.filter(o=>o.category===cat);
 const nm=k=>attrList(k).filter(a=>a.is_active!==false).map(a=>a.name);
 const counts={shape:attrList('shape').length,color:attrList('color').length,arrangement:attrList('arrangement').length,tiers:optList('Dried Flowers').length,ribbon:optList('Ribbon').length,previews:previews.length};

 async function run(fn,okMsg){
  setBusy(true);
  try{
   const err=await fn();
   if(err){const m=err.message||String(err);setNotice(/duplicate|unique/i.test(m)?'That entry already exists.':m);return false;}
   await reload();setNotice(okMsg);return true;
  }catch(ex){setNotice(ex.message||'Something went wrong.');return false;}
  finally{setBusy(false);}
 }

 async function saveAttr(e){
  e.preventDefault();
  const fd=new FormData(e.currentTarget);const name=(fd.get('name')||'').trim();const active=fd.get('active')==='on';
  if(!name){setNotice('Please enter a name.');return;}
  if(attrList(tab).some(a=>a.id!==edit.id&&a.name.toLowerCase()===name.toLowerCase())){setNotice('That '+singular[tab]+' already exists.');return;}
  const ok=await run(async()=>{
   if(edit.id){
    const {error}=await supabase.from('flower_attributes').update({name,is_active:active}).eq('id',edit.id);if(error)return error;
    if(edit.name!==name){const {error:e2}=await supabase.from('flower_previews').update({[tab]:name}).eq(tab,edit.name);if(e2)return e2;}
    return null;
   }
   const max=Math.max(0,...attrList(tab).map(a=>a.sort_order||0));
   const {error}=await supabase.from('flower_attributes').insert({kind:tab,name,is_active:active,sort_order:max+1});return error;
  },'Saved.');
  if(ok)setEdit(null);
 }
 async function delAttr(a){
  if(!confirm('Delete "'+a.name+'"? Preview images that use it will be removed too.'))return;
  await run(async()=>{
   const r1=await supabase.from('flower_previews').delete().eq(a.kind,a.name);if(r1.error)return r1.error;
   const r2=await supabase.from('flower_attributes').delete().eq('id',a.id);return r2.error;
  },'Deleted.');
 }

 async function saveOpt(e){
  e.preventDefault();
  const fd=new FormData(e.currentTarget);const name=(fd.get('title')||'').trim();const price=Number(fd.get('price'));
  if(!name){setNotice('Please enter a title.');return;}
  if(!Number.isFinite(price)||price<0){setNotice('Enter a valid price of 0 or more.');return;}
  const row={category:tab==='tiers'?'Dried Flowers':'Ribbon',name,description:(fd.get('subtitle')||'').trim(),price,is_in_stock:fd.get('stock')!=='Out of stock',is_active:fd.get('active')==='on'};
  const ok=await run(async()=>{
   const r=edit.id?await supabase.from('customization_options').update(row).eq('id',edit.id):await supabase.from('customization_options').insert(row);return r.error;
  },'Saved.');
  if(ok)setEdit(null);
 }
 async function delOpt(o){
  if(!confirm('Delete "'+o.name+'"?'))return;
  await run(async()=>{const r=await supabase.from('customization_options').delete().eq('id',o.id);return r.error;},'Deleted.');
 }
 async function toggleStock(o){
  await run(async()=>{const r=await supabase.from('customization_options').update({is_in_stock:o.is_in_stock===false}).eq('id',o.id);return r.error;},'Stock updated.');
 }

 async function savePreview({shape,color,arrangement,file}){
  if(!shape){setNotice('Add a flower shape first.');return;}
  if(!file&&!edit.image_url){setNotice('Please choose an image.');return;}
  if(file&&!file.type.startsWith('image/')){setNotice('That file is not an image.');return;}
  if(file&&file.size>5*1024*1024){setNotice('Image must be 5 MB or smaller.');return;}
  const ok=await run(async()=>{
   let url=edit.image_url||'';
   if(file){
    const path='previews/'+Date.now()+'-'+file.name.replace(/[^a-zA-Z0-9.-]/g,'-');
    const {error:ue}=await supabase.storage.from('bouquet-images').upload(path,file,{upsert:true});if(ue)return ue;
    url=supabase.storage.from('bouquet-images').getPublicUrl(path).data.publicUrl;
   }
   const row={shape,color,arrangement,image_url:url};
   if(edit.id){const {error}=await supabase.from('flower_previews').update(row).eq('id',edit.id);return error;}
   const {error}=await supabase.from('flower_previews').upsert(row,{onConflict:'shape,color,arrangement'});return error;
  },'Preview saved.');
  if(ok)setEdit(null);
 }
 async function delPreview(p){
  if(!confirm('Delete this preview image?'))return;
  await run(async()=>{const r=await supabase.from('flower_previews').delete().eq('id',p.id);return r.error;},'Deleted.');
 }

 const label=p=>[p.shape,p.color||'Any color'].join(' · ');
 const optRows=tab==='tiers'?optList('Dried Flowers'):optList('Ribbon');
 const cancelBtn=<button type="button" className="btn btn-outline-green" onClick={()=>setEdit(null)}>Cancel</button>;

 return <>
  <div className="admin-heading"><div><h1>Flower customization</h1><p>Manage what customers can choose when they tap Customize order.</p></div></div>
  <div className="admin-panel">
   <div className="admin-toolbar">
    <div className="filter-pills">{tabs.map(([k,l])=><button key={k} className={tab===k?'selected':''} onClick={()=>{setTab(k);setEdit(null);}}>{l}<span className="pill-count">{counts[k]}</span></button>)}</div>
    <button className="btn btn-green" onClick={()=>setEdit({})}><Plus size={16}/> Add {singular[tab]}</button>
   </div>

   {isAttr&&(attrList(tab).length?attrList(tab).map(a=><div className="manage-row" key={a.id}><div className="grow"><b>{a.name}</b><small>{singular[tab]} option</small></div><span className={'status '+(a.is_active!==false?'approved':'disapproved')}>{a.is_active!==false?'Visible':'Hidden'}</span><button className="btn btn-outline-green btn-sm" onClick={()=>setEdit(a)}>Edit</button><button className="icon-btn danger" onClick={()=>delAttr(a)} title="Delete"><Trash2 size={16}/></button></div>):<div className="empty-state compact"><Flower2 size={28}/><h3>Nothing here yet</h3><p>Add your first {singular[tab]}.</p></div>)}

   {(tab==='tiers'||tab==='ribbon')&&(optRows.length?optRows.map(o=><div className="manage-row" key={o.id}><div className="grow"><b>{o.name}</b><small>{o.description||'No subtitle'}{o.is_active===false?' · Hidden':''}</small></div><b>{money(o.price)}</b><button className={'status stock '+(o.is_in_stock===false?'disapproved':'approved')} onClick={()=>toggleStock(o)} title="Click to toggle stock">{o.is_in_stock===false?'Out of stock':'In stock'}</button><button className="btn btn-outline-green btn-sm" onClick={()=>setEdit(o)}>Edit</button><button className="icon-btn danger" onClick={()=>delOpt(o)} title="Delete"><Trash2 size={16}/></button></div>):<div className="empty-state compact"><SlidersHorizontal size={28}/><h3>Nothing here yet</h3><p>Add your first {singular[tab]}.</p></div>)}

   {tab==='previews'&&(previews.length?<div className="preview-grid">{previews.map(p=><div className="preview-card" key={p.id}><img src={p.image_url} alt={label(p)}/><div className="meta"><b>{p.shape}</b><small>{p.color||'Any color'}</small></div><div className="actions"><button className="btn btn-outline-green btn-sm" onClick={()=>setEdit(p)}>Edit</button><button className="icon-btn danger" onClick={()=>delPreview(p)} title="Delete"><Trash2 size={16}/></button></div></div>)}</div>:<div className="empty-state compact"><UploadIcon size={28}/><h3>No preview images yet</h3><p>Upload a photo for a flower combination to show it on the live summary card.</p></div>)}
  </div>

  {edit&&<Modal title={(edit.id?'Edit ':'Add ')+singular[tab]} close={()=>setEdit(null)}>
   {isAttr&&<form className="form-grid" onSubmit={saveAttr}><Field label="Name" name="name" wide defaultValue={edit.name||''} placeholder={tab==='shape'?'e.g. Rose':tab==='color'?'e.g. Cream':'e.g. Center'}/><label className="checkline"><input type="checkbox" name="active" defaultChecked={edit.is_active!==false}/> Visible to customers</label><div className="admin-form-actions"><button className="btn btn-green" disabled={busy}>{busy?'Saving...':'Save'}</button>{cancelBtn}</div></form>}
   {(tab==='tiers'||tab==='ribbon')&&<form className="form-grid" onSubmit={saveOpt}><Field label="Title" name="title" required wide defaultValue={edit.name||''} placeholder={tab==='tiers'?'6 pieces – Roses':'Satin ribbon'}/><Field label="Subtitle" name="subtitle" wide defaultValue={edit.description||''} placeholder="Short description shown under the title"/><Field label="Price (₱)" name="price" type="number" min="0" step="0.01" required defaultValue={edit.price===undefined?'':edit.price}/><Field label="Stock availability" name="stock" options={['In stock','Out of stock']} defaultValue={edit.is_in_stock===false?'Out of stock':'In stock'}/><label className="checkline"><input type="checkbox" name="active" defaultChecked={edit.is_active!==false}/> Visible to customers</label><div className="admin-form-actions"><button className="btn btn-green" disabled={busy}>{busy?'Saving...':'Save'}</button>{cancelBtn}</div></form>}
   {tab==='previews'&&<PreviewForm edit={edit} shapes={nm('shape')} colors={nm('color')} places={nm('arrangement')} busy={busy} onSave={savePreview} onCancel={()=>setEdit(null)}/>}
  </Modal>}
 </>;
}

function Modal({title,close,children,wide}){return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className={'modal-card'+(wide?' wide':'')}><div className="modal-heading"><h3>{title}</h3><button className="icon-btn" onClick={close}><X size={18}/></button></div>{children}</div></div>}
function ProductCarousel({products}){
 const ref=useRef(null);
 const [paused,setPaused]=useState(false);
 const step=dir=>{const el=ref.current;if(!el)return;const slide=el.querySelector('.carousel-slide');const w=slide?slide.getBoundingClientRect().width+22:el.clientWidth;const atEnd=el.scrollLeft+el.clientWidth>=el.scrollWidth-4;if(dir>0&&atEnd)el.scrollTo({left:0,behavior:'smooth'});else if(dir<0&&el.scrollLeft<=4)el.scrollTo({left:el.scrollWidth,behavior:'smooth'});else el.scrollBy({left:dir*w,behavior:'smooth'});};
 useEffect(()=>{if(paused||products.length<2)return;const t=setInterval(()=>step(1),4000);return()=>clearInterval(t);},[paused,products.length]);
 if(!products.length)return <p className="muted text-center">No bouquets listed yet.</p>;
 return <div className="carousel" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)} onTouchStart={()=>setPaused(true)}>
  <button className="carousel-btn prev" onClick={()=>step(-1)} aria-label="Previous"><ChevronLeft size={20}/></button>
  <div className="carousel-track" ref={ref}>{products.map(p=><div className="product-card carousel-slide" key={p.id}><img src={p.image_url||'https://images.unsplash.com/photo-1494972308805-463bc619d34e?w=600'} alt={p.name}/><div><small>{p.category}</small><b>{p.name}</b><span>{money(p.price)}</span></div></div>)}</div>
  <button className="carousel-btn next" onClick={()=>step(1)} aria-label="Next"><ChevronRight size={20}/></button>
 </div>;
}

function NoticeModal({text,close}){
 useEffect(()=>{const t=setTimeout(close,6000);return()=>clearTimeout(t);},[text]);
 return <div className="modal-backdrop notice-modal" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
  <div className="modal-card notice-card"><p>{text}</p><div className="admin-form-actions"><button className="btn btn-green" onClick={close}>OK</button></div></div>
 </div>;
}

function Field({label,name,type='text',defaultValue='',value,onChange,options,placeholder,wide,required,pattern,minLength,min,step,msg}){
 const [show,setShow]=useState(false);
 const [err,setErr]=useState('');
 const isReq=Boolean(required)||['name','email','password'].includes(name);
 const isPw=type==='password';
 const today=new Date().toISOString().slice(0,10);
 const check=el=>{const v=el.validity;let m='';if(!v.valid){if(v.valueMissing)m='This field is required.';else if(v.typeMismatch)m=type==='email'?'Enter a valid email address, e.g. name@example.com.':type==='url'?(msg||'Enter a full link starting with https://'):'Invalid value.';else if(v.patternMismatch)m=msg||'Invalid format.';else if(v.tooShort)m='Must be at least '+minLength+' characters.';else if(v.rangeUnderflow)m=type==='date'?'Pick today or a later date.':'Must be '+min+' or more.';else if(v.stepMismatch||v.badInput)m='Enter a valid number.';else m=el.validationMessage;}setErr(m);return m;};
 const handle=e=>{if(err)check(e.target);onChange?.(e.target.value);};
 return <label className={'field'+(wide?' wide':'')+(err?' has-error':'')}><span>{label}</span>{options
  ?<select className="form-select" name={name} value={value} defaultValue={value===undefined?defaultValue:undefined} onChange={handle}>{options.map(o=><option key={o}>{o}</option>)}</select>
  :<div className="input-wrap"><input className={'form-control'+(isPw?' has-toggle':'')} name={name} type={isPw&&show?'text':type} defaultValue={value===undefined?defaultValue:undefined} value={value} onChange={handle} onBlur={e=>check(e.target)} onInvalid={e=>{e.preventDefault();check(e.target);}} placeholder={placeholder} required={isReq} pattern={pattern} minLength={minLength} min={type==='date'&&min===undefined?today:min} step={step} aria-invalid={err?'true':undefined}/>{isPw&&<button type="button" className="pw-toggle" onClick={()=>setShow(s=>!s)} aria-label={show?'Hide password':'Show password'} title={show?'Hide password':'Show password'}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button>}</div>}{err&&<em className="field-error" role="alert">{err}</em>}</label>;
}

export default App;

function PillCarousel({children}){
 const ref=useRef(null);
 const go=d=>ref.current&&ref.current.scrollBy({left:d*ref.current.clientWidth*.7,behavior:'smooth'});
 return <div className="pill-carousel"><button type="button" className="pc-btn prev" onClick={()=>go(-1)} aria-label="Previous"><ChevronLeft size={18}/></button><div className="filter-pills" ref={ref}>{children}</div><button type="button" className="pc-btn next" onClick={()=>go(1)} aria-label="Next"><ChevronRight size={18}/></button></div>;
}
function NotificationList({notifications,markRead,markAll}){
 const [tab,setTab]=useState('all');
 const unread=notifications.filter(n=>!n.is_read).length;
 const list=tab==='unread'?notifications.filter(n=>!n.is_read):notifications;
 return <div className="notification-list">
  <div className="notif-head"><h3><Bell size={18}/> Notifications</h3>{unread>0&&<button className="text-link" onClick={markAll}>Mark all as read</button>}</div>
  <div className="notif-tabs"><button className={tab==='all'?'on':''} onClick={()=>setTab('all')}>All</button><button className={tab==='unread'?'on':''} onClick={()=>setTab('unread')}>Unread{unread>0&&<em>{unread}</em>}</button></div>
  {list.map(n=><div key={n.id} className={'notification '+(n.is_read?'read':'unread')} onClick={()=>!n.is_read&&markRead(n.id)}><i className="n-dot"/><div><b>{n.title}</b><p>{n.message}</p><small>{new Date(n.created_at).toLocaleString()}</small></div></div>)}
  {!list.length&&<p className="muted">{tab==='unread'?'No unread notifications.':'No notifications yet.'}</p>}
 </div>;
}
function AccountMenu({profile,isAdmin,setPage}){
 const [open,setOpen]=useState(false);const ref=useRef(null);
 useEffect(()=>{const h=e=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false)};document.addEventListener('mousedown',h);return()=>document.removeEventListener('mousedown',h);},[]);
 const go=p=>{setPage(p);setOpen(false);};
 return <div className="acct" ref={ref}><button className="user-chip" onClick={()=>setOpen(o=>!o)}><UserRound size={16}/><span>{isAdmin?'Admin':(profile?.full_name?.split(' ')[0]||'Account')}</span></button>
  {open&&<div className="acct-menu"><div className="acct-head"><b>{profile?.full_name||'Account'}</b><small>{profile?.mobile_number||''}</small></div>
   {isAdmin?<button onClick={()=>go('admin')}>Admin dashboard</button>:<><button onClick={()=>go('orders')}>My orders &amp; notifications</button><button onClick={()=>go('profile')}>Profile settings</button></>}
   <button onClick={()=>go('appearance')}>Appearance</button></div>}</div>;
}
function AppearancePage({theme,setTheme}){
 const opts=[['light','Light','Bright and clean'],['dark','Dark','Easy on the eyes at night'],['system','System','Match your device']];
 return <section className="container page-section"><div className="page-title"><h1>Appearance.</h1></div>
  <div className="settings-card">{opts.map(([k,l,d])=><button key={k} className={'option-choice'+(theme===k?' active':'')} onClick={()=>setTheme(k)}><span className="radio-dot">{theme===k&&<i/>}</span><span className="grow"><b>{l}</b><small>{d}</small></span></button>)}</div></section>;
}
function ProfilePage({profile,email,saveProfile,changePassword}){
 return <section className="container page-section"><div className="page-title"><h1>Profile settings.</h1></div>
  <div className="settings-grid">
   <form className="settings-card" onSubmit={saveProfile}><h3>Your details</h3><p className="muted">{email}</p>
    <Field label="Full name" name="full_name" required defaultValue={profile?.full_name||''}/>
    <Field label="Mobile number" name="mobile" defaultValue={profile?.mobile_number||''} pattern={PH_MOBILE} msg="Enter a valid PH mobile number, e.g. 0917 123 4567."/>
    <Field label="Facebook account link" name="facebook" type="url" defaultValue={profile?.facebook_url||''} msg="Enter a full link starting with https://"/>
    <button className="btn btn-green mt-2">Save changes</button></form>
   <form className="settings-card" onSubmit={changePassword}><h3>Change password</h3>
    <Field label="New password" name="pw" type="password" required minLength={6}/>
    <Field label="Confirm new password" name="pw2" type="password" required minLength={6}/>
    <button className="btn btn-green mt-2">Update password</button></form>
  </div></section>;
}
function CardMessageBox({value,onChange}){
 const [picker,setPicker]=useState(false);
 const ta=useRef(null);
 const addEmoji=e=>{const el=ta.current;const s=el?el.selectionStart:value.length;const en=el?el.selectionEnd:value.length;const next=(value.slice(0,s)+e+value.slice(en)).slice(0,200);onChange(next);setTimeout(()=>{if(el){el.focus();const p=s+e.length;el.setSelectionRange(p,p);}},0);};
 return <div className="card-note">
  <label className="field-label">Message to write on your card</label>
  {picker&&<div className="emoji-panel">{EMOJIS.map(e=><button type="button" key={e} onClick={()=>addEmoji(e)}>{e}</button>)}</div>}
  <textarea ref={ta} rows="3" maxLength={200} value={value} onChange={e=>onChange(e.target.value)} placeholder="e.g. Happy birthday, Mama! Love, Angel 💐"/>
  <div className="card-note-bar"><button type="button" className="emoji-toggle" onClick={()=>setPicker(p=>!p)} aria-label="Emoji" title="Emoji">☺</button><small className="muted">{value.length}/200 · required so the owner knows what to write</small></div>
 </div>;
}