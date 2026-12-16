const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let state={produk:[],transaksi:[],cart:[],activeTrx:null};
const money=n=>'Rp'+Number(n||0).toLocaleString('id-ID');
const dateText=s=>new Date(s).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'});

// Penyimpanan lokal: cocok untuk GitHub Pages yang tidak menjalankan backend Python.
// Data tersimpan di browser/perangkat yang sama melalui localStorage.
const STORAGE_KEY='gorengantirex99_data_v1';
const DATA_AWAL=[
 {nama:'Risol Sayur',harga:4000,stok:25},{nama:'Risol Coklat Lumer',harga:5000,stok:18},
 {nama:'Risol Matcha Lumer',harga:5000,stok:12},{nama:'Risol Tuna Jagung',harga:5000,stok:15},
 {nama:'Risol Pizza',harga:5000,stok:15},{nama:'Risol Mayo Sosis',harga:6000,stok:18},
 {nama:'Risol Coklat Keju',harga:6000,stok:15},{nama:'Risol Oreo',harga:7000,stok:14},
 {nama:'Risol Oreo Tiramisu',harga:7000,stok:12},{nama:'Risol Abon Sapi',harga:7000,stok:12},
 {nama:'Risol Taro',harga:7000,stok:15},{nama:'Risol Red Velvet',harga:7000,stok:15}
];
function makeId(){return (window.crypto&&crypto.randomUUID)?crypto.randomUUID():'id-'+Date.now()+'-'+Math.random().toString(16).slice(2)}
function loadLocalData(){
 try{const raw=localStorage.getItem(STORAGE_KEY);if(raw){const d=JSON.parse(raw);if(Array.isArray(d.produk)&&Array.isArray(d.transaksi))return d}}
 catch(e){console.warn('Data lokal tidak dapat dibaca:',e)}
 const d={produk:DATA_AWAL.map(p=>({...p,id:makeId()})),transaksi:[]};saveLocalData(d);return d;
}
function saveLocalData(d){localStorage.setItem(STORAGE_KEY,JSON.stringify(d));}
async function api(url,options={}){
 const method=(options.method||'GET').toUpperCase();let d=loadLocalData();
 let body={};try{body=options.body?JSON.parse(options.body):{}}catch(e){throw Error('Data yang dikirim tidak valid.')}
 if(method==='GET'&&url==='/api/data')return d;
 if(method!=='POST')throw Error('Permintaan tidak didukung.');
 if(url==='/api/products'){
  const nama=String(body.nama||'').trim(),harga=Number(body.harga),stok=Number(body.stok);
  if(!nama||!Number.isInteger(harga)||harga<=0||!Number.isInteger(stok)||stok<0)throw Error('Nama wajib diisi, harga harus lebih dari 0, dan stok tidak boleh negatif.');
  if(d.produk.some(p=>p.nama.toLowerCase()===nama.toLowerCase()))throw Error('Nama produk sudah terdaftar.');
  const p={id:makeId(),nama,harga,stok};d.produk.push(p);saveLocalData(d);return p;
 }
 if(url.startsWith('/api/products/')){
  const id=decodeURIComponent(url.split('/').pop()),p=d.produk.find(x=>x.id===id);if(!p)throw Error('Produk tidak ditemukan.');
  if(body.action==='delete'){d.produk=d.produk.filter(x=>x.id!==id);saveLocalData(d);return {message:'Produk dihapus.'};}
  const nama=String(body.nama??p.nama).trim(),harga=Number(body.harga??p.harga),stok=Number(body.stok??p.stok);
  if(!nama||!Number.isInteger(harga)||harga<=0||!Number.isInteger(stok)||stok<0)throw Error('Periksa kembali nama, harga, dan stok.');
  if(d.produk.some(x=>x.id!==id&&x.nama.toLowerCase()===nama.toLowerCase()))throw Error('Nama produk sudah digunakan.');
  Object.assign(p,{nama,harga,stok});saveLocalData(d);return p;
 }
 if(url==='/api/stock'){
  const p=d.produk.find(x=>x.id===body.id),jumlah=Number(body.jumlah);if(!p)throw Error('Produk tidak ditemukan.');
  if(!Number.isInteger(jumlah)||jumlah<=0)throw Error('Jumlah stok harus berupa bilangan bulat lebih dari 0.');
  p.stok+=jumlah;saveLocalData(d);return p;
 }
 if(url==='/api/transactions'){
  if(!Array.isArray(body.items)||!body.items.length)throw Error('Keranjang masih kosong.');
  const bayar=Number(body.bayar);let total=0,cart=[];
  for(const it of body.items){const p=d.produk.find(x=>x.id===it.id),qty=Number(it.jumlah);if(!p||!Number.isInteger(qty)||qty<=0)throw Error('Produk atau jumlah pembelian tidak valid.');if(qty>p.stok)throw Error(`Stok ${p.nama} tidak mencukupi. Tersedia ${p.stok} buah.`);const subtotal=p.harga*qty;total+=subtotal;cart.push({id:p.id,nama:p.nama,harga:p.harga,jumlah:qty,subtotal});}
  if(!Number.isFinite(bayar)||bayar<total)throw Error('Uang pembayaran kurang dari total belanja.');
  cart.forEach(it=>{const p=d.produk.find(x=>x.id===it.id);p.stok-=it.jumlah;});
  const trx={id:makeId(),tanggal:new Date().toISOString(),barang:cart,total,bayar,kembalian:bayar-total};d.transaksi.push(trx);saveLocalData(d);return trx;
 }
 throw Error('Fitur tidak ditemukan.');
}
async function refresh(){const d=await api('/api/data');state.produk=d.produk;state.transaksi=d.transaksi;renderAll()}
function toast(msg,error=false){const t=$('#toast');t.textContent=msg;t.className='toast show'+(error?' error':'');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.className='toast',2800)}
function showPage(name){$$('.page').forEach(x=>x.classList.toggle('active',x.id==='page-'+name));$$('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.page===name));const titles={dashboard:'Dashboard',products:'Produk & Stok',sales:'Transaksi Penjualan',history:'Riwayat Transaksi',reports:'Laporan Penjualan'};$('#pageTitle').textContent=titles[name];$('#sidebar').classList.remove('open');if(name==='sales')renderSales();if(name==='reports')renderReports()}
function stockStatus(n){return n===0?'<span class="status out">Habis</span>':n<=5?'<span class="status low">Stok rendah</span>':'<span class="status good">Tersedia</span>'}
function renderAll(){renderDashboard();renderProducts();renderSales();renderHistory();renderReports()}
function renderDashboard(){let rev=state.transaksi.reduce((a,t)=>a+t.total,0),sold=state.transaksi.reduce((a,t)=>a+t.barang.reduce((b,x)=>b+x.jumlah,0),0),stock=state.produk.reduce((a,p)=>a+p.stok,0);$('#statRevenue').textContent=money(rev);$('#statTransactions').textContent=state.transaksi.length;$('#statSold').textContent=sold;$('#statStock').textContent=stock;let low=state.produk.filter(p=>p.stok<=5).sort((a,b)=>a.stok-b.stok);$('#lowStockList').innerHTML=low.length?low.map(p=>`<div class="low-stock-item"><div class="food-icon">🥟</div><div><b>${esc(p.nama)}</b><small>Persediaan perlu ditambah</small></div><span class="stock-number">${p.stok} buah</span></div>`).join(''):'<div class="cart-empty" style="min-height:100px;font-size:22px">✨<b>Semua stok aman</b><span>Tidak ada stok yang menipis.</span></div>';let recent=[...state.transaksi].reverse().slice(0,5);$('#recentTable').innerHTML=recent.length?recent.map(t=>`<tr><td>${dateText(t.tanggal)}</td><td>${t.barang.reduce((a,b)=>a+b.jumlah,0)} buah</td><td><b>${money(t.total)}</b></td><td><span class="status good">Berhasil</span></td></tr>`).join(''):'<tr><td colspan="4" style="text-align:center;color:#aaa;padding:25px">Belum ada transaksi.</td></tr>';drawChart()}
function drawChart(){const c=$('#salesChart'),ctx=c.getContext('2d'),rect=c.getBoundingClientRect(),dpr=window.devicePixelRatio||1;c.width=rect.width*dpr;c.height=rect.height*dpr;ctx.scale(dpr,dpr);const w=rect.width,h=rect.height;ctx.clearRect(0,0,w,h);let map={};state.transaksi.forEach(t=>{let d=new Date(t.tanggal).toLocaleDateString('id-ID',{day:'2-digit',month:'short'});map[d]=(map[d]||0)+t.total});let entries=Object.entries(map).slice(-7);$('#chartEmpty').hidden=entries.length>0;if(!entries.length)return;let max=Math.max(...entries.map(x=>x[1]),1),left=38,bottom=25,top=12,plotH=h-top-bottom,plotW=w-left-10;ctx.font='10px DM Sans';ctx.textAlign='right';ctx.fillStyle='#aaa';for(let i=0;i<4;i++){let y=top+plotH*i/3;ctx.strokeStyle='#f1eeeb';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-5,y);ctx.stroke();ctx.fillText(i===0?shortMoney(max):i===1?shortMoney(max*2/3):i===2?shortMoney(max/3):'0',left-7,y+3)}let step=plotW/entries.length;entries.forEach(([label,val],i)=>{let bh=val/max*(plotH-7),x=left+i*step+step*.25,y=top+plotH-bh;ctx.fillStyle='#f1b184';roundRect(ctx,x,y,Math.max(9,step*.5),bh,5);ctx.fill();ctx.fillStyle='#999';ctx.textAlign='center';ctx.fillText(label,x+Math.max(9,step*.5)/2,h-5)})}
function shortMoney(n){return n>=1e6?(n/1e6).toFixed(1)+'jt':n>=1000?Math.round(n/1000)+'rb':Math.round(n)}function roundRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r)}
function renderProducts(){let q=($('#productSearch')?.value||'').toLowerCase();let list=state.produk.filter(p=>p.nama.toLowerCase().includes(q));$('#productCount').textContent=`${list.length} dari ${state.produk.length} produk`;$('#productsTable').innerHTML=list.length?list.map(p=>`<tr><td><div class="product-cell"><div class="product-thumb">🥟</div><b>${esc(p.nama)}</b></div></td><td>${money(p.harga)}</td><td><b>${p.stok}</b> buah</td><td>${stockStatus(p.stok)}</td><td class="right"><button class="action-btn" onclick="editProduct('${p.id}')">Edit</button><button class="action-btn" onclick="addStock('${p.id}')">+ Stok</button><button class="action-btn" onclick="deleteProduct('${p.id}')">Hapus</button></td></tr>`).join(''):'<tr><td colspan="5" style="text-align:center;padding:25px;color:#aaa">Produk tidak ditemukan.</td></tr>'}
function openProduct(p){$('#productForm').reset();$('#productId').value=p?.id||'';$('#modalTitle').textContent=p?'Edit Produk':'Tambah Produk';$('#productName').value=p?.nama||'';$('#productPrice').value=p?.harga||'';$('#productStock').value=p?.stok??'';$('#productModal').classList.add('show')}
window.editProduct=id=>openProduct(state.produk.find(p=>p.id===id));window.addStock=async id=>{let p=state.produk.find(x=>x.id===id),s=prompt(`Tambah stok untuk ${p.nama}. Masukkan jumlah:`);if(s===null)return;let n=Number(s);if(!Number.isInteger(n)||n<=0)return toast('Jumlah harus berupa bilangan bulat lebih dari 0.',true);try{await api('/api/stock',{method:'POST',body:JSON.stringify({id,jumlah:n})});await refresh();toast('Stok berhasil ditambahkan.')}catch(e){toast(e.message,true)}};window.deleteProduct=async id=>{let p=state.produk.find(x=>x.id===id);if(!confirm(`Hapus produk ${p.nama}?`))return;try{await api('/api/products/'+id,{method:'POST',body:JSON.stringify({action:'delete'})});state.cart=state.cart.filter(x=>x.id!==id);await refresh();toast('Produk berhasil dihapus.')}catch(e){toast(e.message,true)}};

function renderSales(){
  let q = ($('#salesSearch')?.value || '').toLowerCase();
  let list = state.produk.filter(p =>
    p.nama.toLowerCase().includes(q)
  );

  $('#salesProducts').innerHTML = list.length
    ? list.map(p => `
      <div class="sale-product ${p.stok===0?'disabled':''}"
           data-product-id="${esc(p.id)}">
        <div class="product-thumb">🥟</div>
        <div>
          <b>${esc(p.nama)}</b>
          <small>${money(p.harga)} · Stok ${p.stok}</small>
        </div>
        <span class="add">${p.stok ? '+' : '–'}</span>
      </div>
    `).join('')
    : '<div class="muted">Produk tidak ditemukan.</div>';

  renderCart();
}
document.querySelector('#salesProducts').addEventListener('click', function(e){
  const card = e.target.closest('.sale-product');
  if (!card || card.classList.contains('disabled')) return;

  const id = card.dataset.productId;
  if (id) {
    window.addToCart(id);
    alert('Produk berhasil dipilih!');
  }
});
$('#salesProducts').addEventListener('click', function(e){
  const card = e.target.closest('.sale-product');
  if (!card || card.classList.contains('disabled')) return;

  const id = card.dataset.productId;
  if (id) window.addToCart(id);
});
window.addToCart=id=>{let p=state.produk.find(x=>x.id===id),item=state.cart.find(x=>x.id===id);if(!p||p.stok===0)return;if(item){if(item.jumlah>=p.stok)return toast('Jumlah melebihi stok tersedia.',true);item.jumlah++}else state.cart.push({id,jumlah:1});renderCart()};window.changeQty=(id,delta)=>{let x=state.cart.find(a=>a.id===id),p=state.produk.find(a=>a.id===id);if(!x)return;x.jumlah+=delta;if(x.jumlah<=0)state.cart=state.cart.filter(a=>a.id!==id);else if(x.jumlah>p.stok){x.jumlah=p.stok;toast('Jumlah sudah mencapai stok tersedia.',true)}renderCart()};function renderCart(){let count=state.cart.reduce((a,x)=>a+x.jumlah,0),total=state.cart.reduce((a,x)=>{let p=state.produk.find(z=>z.id===x.id);return a+(p?p.harga*x.jumlah:0)},0);$('#cartCount').textContent=count+' buah';$('#cartSubtotal').textContent=money(total);$('#cartTotal').textContent=money(total);$('#cartItems').innerHTML=state.cart.length?state.cart.map(x=>{let p=state.produk.find(z=>z.id===x.id);return p?`<div class="cart-row"><div class="product-thumb">🥟</div><div class="cart-row-info"><b>${esc(p.nama)}</b><small>${money(p.harga*x.jumlah)}</small></div><div class="qty-control"><button onclick="changeQty('${x.id}',-1)">−</button><span>${x.jumlah}</span><button onclick="changeQty('${x.id}',1)">+</button></div></div>`:''}).join(''):'<div class="cart-empty">🛍️<b>Keranjang masih kosong</b><span>Pilih produk untuk memulai transaksi.</span></div>';let cash=Number($('#cashInput').value||0);$('#changeAmount').textContent=money(Math.max(0,cash-total));$('#checkoutBtn').disabled=!count||cash<total}
$('#cashInput').addEventListener('input',renderCart);$('#clearCart').onclick=()=>{state.cart=[];renderCart()};$('#checkoutBtn').onclick=async()=>{let total=state.cart.reduce((a,x)=>a+state.produk.find(p=>p.id===x.id).harga*x.jumlah,0),bayar=Number($('#cashInput').value);if(bayar<total)return toast('Uang pembayaran belum mencukupi.',true);try{let t=await api('/api/transactions',{method:'POST',body:JSON.stringify({items:state.cart,bayar})});state.cart=[];$('#cashInput').value='';await refresh();showPage('history');showDetail(t.id);toast('Transaksi berhasil disimpan!')}catch(e){toast(e.message,true)}};
function renderHistory(){let q=($('#historySearch')?.value||'').toLowerCase(),list=[...state.transaksi].reverse().filter(t=>t.id.toLowerCase().includes(q)||dateText(t.tanggal).toLowerCase().includes(q));$('#historyTable').innerHTML=list.length?list.map(t=>`<tr><td><b>#${t.id.slice(0,8).toUpperCase()}</b></td><td>${dateText(t.tanggal)}</td><td>${t.barang.reduce((a,x)=>a+x.jumlah,0)} buah</td><td><b>${money(t.total)}</b></td><td><button class="action-btn" onclick="showDetail('${t.id}')">Detail</button></td></tr>`).join(''):'<tr><td colspan="5" style="text-align:center;padding:25px;color:#aaa">Belum ada transaksi.</td></tr>'}
window.showDetail=id=>{let t=state.transaksi.find(x=>x.id===id);if(!t)return;state.activeTrx=t;$('#detailDate').textContent=dateText(t.tanggal);$('#detailContent').innerHTML=`<div class="detail-items">${t.barang.map(x=>`<div class="detail-row"><span>${esc(x.nama)} × ${x.jumlah}</span><b>${money(x.subtotal)}</b></div>`).join('')}</div><div class="detail-row detail-total"><span>Total</span><b>${money(t.total)}</b></div><div class="detail-row"><span>Uang diterima</span><b>${money(t.bayar)}</b></div><div class="detail-row"><span>Kembalian</span><b style="color:var(--green)">${money(t.kembalian)}</b></div>`;$('#detailModal').classList.add('show')};
function renderReports(){let rev=state.transaksi.reduce((a,t)=>a+t.total,0),sold=state.transaksi.reduce((a,t)=>a+t.barang.reduce((b,x)=>b+x.jumlah,0),0);$('#reportRevenue').textContent=money(rev);$('#reportTransactions').textContent=state.transaksi.length;$('#reportSold').textContent=sold;let agg={};state.transaksi.forEach(t=>t.barang.forEach(x=>{if(!agg[x.nama])agg[x.nama]={jumlah:0,pendapatan:0};agg[x.nama].jumlah+=x.jumlah;agg[x.nama].pendapatan+=x.subtotal}));let rows=Object.entries(agg).sort((a,b)=>b[1].jumlah-a[1].jumlah);$('#reportTable').innerHTML=rows.length?rows.map(([n,x])=>`<tr><td><b>${esc(n)}</b></td><td>${x.jumlah} buah</td><td><b>${money(x.pendapatan)}</b></td></tr>`).join(''):'<tr><td colspan="3" style="text-align:center;padding:25px;color:#aaa">Belum ada data penjualan.</td></tr>'}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
$('#productForm').onsubmit=async e=>{e.preventDefault();let id=$('#productId').value,payload={nama:$('#productName').value.trim(),harga:Number($('#productPrice').value),stok:Number($('#productStock').value)};try{await api(id?'/api/products/'+id:'/api/products',{method:'POST',body:JSON.stringify(payload)});$('#productModal').classList.remove('show');await refresh();toast(id?'Produk berhasil diperbarui.':'Produk berhasil ditambahkan.')}catch(e){toast(e.message,true)}};
$('#addProductBtn').onclick=()=>openProduct();$('#productSearch').addEventListener('input',renderProducts);$('#salesSearch').addEventListener('input',renderSales);$('#historySearch').addEventListener('input',renderHistory);$$('.nav-item').forEach(b=>b.onclick=()=>showPage(b.dataset.page));$$('[data-goto]').forEach(b=>b.onclick=()=>showPage(b.dataset.goto));$$('[data-close]').forEach(b=>b.onclick=()=>$('#'+b.dataset.close).classList.remove('show'));$$('.modal-backdrop').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('show')}));$('#mobileMenu').onclick=()=>$('#sidebar').classList.toggle('open');$('#printReport').onclick=()=>window.print();$('#printReceipt').onclick=()=>{let t=state.activeTrx;if(!t)return;let w=window.open('','_blank','width=380,height=600');if(!w)return toast('Izinkan pop-up untuk mencetak struk.',true);w.document.write(`<html><head><title>Struk RisolKu</title><style>body{font:13px monospace;padding:20px}h2,p{text-align:center}hr{border:0;border-top:1px dashed #888}.r{display:flex;justify-content:space-between;margin:9px 0}</style></head><body><h2>🥟 RISOLKU</h2><p>Struk Pembelian</p><hr><p>${dateText(t.tanggal)}</p>${t.barang.map(x=>`<div class="r"><span>${esc(x.nama)} x${x.jumlah}</span><b>${money(x.subtotal)}</b></div>`).join('')}<hr><div class="r"><b>Total</b><b>${money(t.total)}</b></div><div class="r"><span>Bayar</span><b>${money(t.bayar)}</b></div><div class="r"><span>Kembalian</span><b>${money(t.kembalian)}</b></div><hr><p>Terima kasih telah berbelanja!</p><script>window.print()<\/script></body></html>`);w.document.close()};
$('#today').textContent=new Date().toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric'});refresh().catch(e=>toast(e.message,true));window.addEventListener('resize',()=>{if($('#page-dashboard').classList.contains('active'))drawChart()});
console.log("Tes addToCart:", typeof window.addToCart);
alert(typeof window.addToCart);
alert('addToCart: ' + typeof window.addToCart);
