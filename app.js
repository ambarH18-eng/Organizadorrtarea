
const STORAGE_KEY = 'tareasApp_v2';

const qs = s => document.querySelector(s);
const qsa = s => Array.from(document.querySelectorAll(s));

const form = qs('#formTarea');
const guardarBtn = qs('#guardarBtn');
const limpiarBtn = qs('#btnLimpiar');
const btnNuevo = qs('#btnNuevo');
const searchInput = qs('#search');
const sortSelect = qs('#sort');

const fMateria = qs('#fMateria');
const fPrioridad = qs('#fPrioridad');
const fEstado = qs('#fEstado');

const grid = qs('#grid');
const modalMask = qs('#modalMask');
const modalTitle = qs('#modalTitle');
const modalMain = qs('#modalMain');
const closeModalBtn = qs('#closeModal');
const modalEditar = qs('#modalEditar');
const modalEliminar = qs('#modalEliminar');
const modalToggle = qs('#modalToggle');

const counts = {
  total: qs('#countTotal'),
  pendiente: qs('#countPendiente'),
  entregada: qs('#countEntregada'),
  retrasada: qs('#countRetrasada')
};

let tareas = [];
let editarID = null;
let currentModalId = null;

const uid = () => 't-' + Date.now();
const prioVal = p => p === 'Baja' ? 1 : p === 'Media' ? 2 : 3;
const escapeHtml = s => (s||'').toString().replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

function load(){
  const raw = localStorage.getItem(STORAGE_KEY);
  try { tareas = raw ? JSON.parse(raw) : []; }
  catch(e){ tareas = []; }
}
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tareas));
}

(function maybeSeed(){
  if(localStorage.getItem(STORAGE_KEY)) return;
  const demo = [
    {id: uid(), fecha: new Date(Date.now()+86400000).toISOString().slice(0,10), materia:'Matemáticas', prioridad:'Alta', titulo:'Hacer ejercicios', descripcion:'Resolver ejercicios del capítulo 3', estado:'Pendiente'},
    {id: uid(), fecha: new Date(Date.now()+3*86400000).toISOString().slice(0,10), materia:'Ciencias', prioridad:'Media', titulo:'Leer artículo', descripcion:'Leer y resumir artículo sobre ecosistemas', estado:'Pendiente'}
  ];
  tareas = demo; save();
})();

function populateFilters(){
  const materias = Array.from(new Set(tareas.map(t => t.materia).filter(Boolean))).sort();
  fMateria.innerHTML = '<option value="">Todas las materias</option>' + materias.map(m => `<option>${m}</option>`).join('');
}

function updateCounts(){
  counts.total.textContent = `Total: ${tareas.length}`;
  counts.pendiente.textContent = `Pendientes: ${tareas.filter(t=>t.estado==='Pendiente').length}`;
  counts.entregada.textContent = `Entregadas: ${tareas.filter(t=>t.estado==='Entregada').length}`;
  counts.retrasada.textContent = `Retrasadas: ${tareas.filter(t=>t.estado==='Retrasada').length}`;
}

function aplicarFiltros(list){
  const q = (searchInput.value || '').toLowerCase().trim();
  const fm = fMateria.value;
  const fp = fPrioridad.value;
  const fe = fEstado.value;

  let resultado = list.slice();
  if(fm) resultado = resultado.filter(t => t.materia === fm);
  if(fp) resultado = resultado.filter(t => t.prioridad === fp);
  if(fe) resultado = resultado.filter(t => t.estado === fe);
  if(q) resultado = resultado.filter(t => (t.titulo + ' ' + t.descripcion).toLowerCase().includes(q));
  return resultado;
}

function aplicarOrden(list){
  const sort = sortSelect.value;
  if(sort === 'fecha-asc') list.sort((a,b)=> a.fecha.localeCompare(b.fecha));
  if(sort === 'fecha-desc') list.sort((a,b)=> b.fecha.localeCompare(a.fecha));
  if(sort === 'prio-asc') list.sort((a,b)=> prioVal(a.prioridad)-prioVal(b.prioridad));
  if(sort === 'prio-desc') list.sort((a,b)=> prioVal(b.prioridad)-prioVal(a.prioridad));
  return list;
}

function marcarRetrasadas(){
  const hoy = new Date().toISOString().slice(0,10);
  tareas.forEach(t => {
    if(t.fecha && t.estado !== 'Entregada' && t.fecha < hoy) t.estado = 'Retrasada';
  });
}


function shortText(text, max=140){
  if(!text) return '';
  const s = text.length > max ? text.slice(0,max) + '...' : text;
  return escapeHtml(s);
}

function badgeClass(prio){
  if(prio==='Baja') return 'prio-baja';
  if(prio==='Media') return 'prio-media';
  return 'prio-alta';
}

function cardFor(t){
  const el = document.createElement('article'); el.className = 'card';
  el.innerHTML = `
    <div class="meta">
      <div>
        <div class="fecha">${escapeHtml(t.fecha || '—')}</div>
        <div class="materia">${escapeHtml(t.materia || 'Sin materia')}</div>
      </div>
      <div class="badge ${badgeClass(t.prioridad)}">${escapeHtml(t.prioridad)}</div>
    </div>

    <div class="actions">
      <button class="btn" data-id-edit="${t.id}" title="Editar">✎</button>
      <button class="btn" data-id-del="${t.id}" title="Eliminar">🗑</button>
    </div>

    <h4 class="titulo">${escapeHtml(t.titulo)}</h4>
    <div class="desc" data-full="${escapeHtml(t.descripcion)}">${shortText(t.descripcion)}</div>

    <div class="card-footer">
      <div class="small muted">${escapeHtml(t.estado)}</div>
      <div style="display:flex; gap:8px">
        <button class="btn" data-id-mark="${t.id}">✔</button>
        <button class="btn" data-id-view="${t.id}">Ver más</button>
      </div>
    </div>
  `;


  el.querySelector('[data-id-edit]').addEventListener('click', ()=> cargarEnForm(t.id));
  el.querySelector('[data-id-del]').addEventListener('click', ()=> eliminarConfirm(t.id));
  el.querySelector('[data-id-mark]').addEventListener('click', ()=> toggleEntregada(t.id));
  el.querySelector('[data-id-view]').addEventListener('click', ()=> abrirModal(t.id));

  const descDiv = el.querySelector('.desc');
  descDiv.addEventListener('click', ()=>{
    if(descDiv.style.maxHeight){ descDiv.style.maxHeight=''; descDiv.style.overflow='visible'; }
    else { descDiv.style.maxHeight='3.6em'; descDiv.style.overflow='hidden'; }
  });

  return el;
}

function render(){
  marcarRetrasadas();
  populateFilters();
  updateCounts();

  let listado = aplicarFiltros(tareas.slice());
  listado = aplicarOrden(listado);

  grid.innerHTML = '';
  if(listado.length === 0){
    grid.innerHTML = '<p class="muted">No hay tareas que mostrar.</p>';
    return;
  }
  listado.forEach(t => grid.appendChild(cardFor(t)));
}

function limpiarForm(){
  form.reset(); qs('#tareaId').value = ''; editarID = null;
}
function cargarEnForm(id){
  const t = tareas.find(x => x.id === id);
  if(!t) return;
  qs('#tareaId').value = t.id;
  qs('#fecha').value = t.fecha;
  qs('#materia').value = t.materia;
  qs('#prioridad').value = t.prioridad;
  qs('#titulo').value = t.titulo;
  qs('#descripcion').value = t.descripcion;
  qs('#estado').value = t.estado;
  window.scrollTo({top:0, behavior:'smooth'});
}

function eliminarConfirm(id){
  if(!confirm('¿Eliminar esta tarea? Esta acción no se puede deshacer.')) return;
  tareas = tareas.filter(t => t.id !== id);
  save(); render();
}

function toggleEntregada(id){
  const t = tareas.find(x => x.id === id); if(!t) return;
  t.estado = t.estado === 'Entregada' ? 'Pendiente' : 'Entregada';
  save(); render();
}

function abrirModal(id){
  const t = tareas.find(x => x.id === id); if(!t) return;
  currentModalId = id;
  modalTitle.textContent = t.titulo;
  modalMain.innerHTML = `
    <div>
      <p><strong>Fecha:</strong> ${escapeHtml(t.fecha)}</p>
      <p><strong>Materia:</strong> ${escapeHtml(t.materia)}</p>
      <p><strong>Prioridad:</strong> ${escapeHtml(t.prioridad)}</p>
      <p><strong>Estado:</strong> ${escapeHtml(t.estado)}</p>
      <hr>
      <p>${escapeHtml(t.descripcion).replaceAll('\\n','<br>')}</p>
    </div>
  `;
  modalMask.style.display = 'flex';
}
function cerrarModal(){
  currentModalId = null; modalMask.style.display = 'none';
}
modalMask.addEventListener('click', (e) => { if(e.target === modalMask) cerrarModal(); });


modalEditar.addEventListener('click', ()=> {
  if(!currentModalId) return;
  cargarEnForm(currentModalId);
  cerrarModal();
});
modalEliminar.addEventListener('click', ()=> { if(!currentModalId) return; eliminarConfirm(currentModalId); cerrarModal(); });
modalToggle.addEventListener('click', ()=> { if(!currentModalId) return; toggleEntregada(currentModalId); cerrarModal(); });

closeModalBtn.addEventListener('click', cerrarModal);

form.addEventListener('submit', (e)=>{
  e.preventDefault();
  const id = qs('#tareaId').value || uid();
  const nueva = {
    id,
    fecha: qs('#fecha').value,
    materia: qs('#materia').value.trim(),
    prioridad: qs('#prioridad').value,
    titulo: qs('#titulo').value.trim(),
    descripcion: qs('#descripcion').value.trim(),
    estado: qs('#estado').value
  };
  const idx = tareas.findIndex(t => t.id === id);
  if(idx >= 0) tareas[idx] = nueva; else tareas.push(nueva);
  save(); render(); limpiarForm();
});

limpiarBtn.addEventListener('click', limpiarForm);
btnNuevo.addEventListener('click', ()=> { limpiarForm(); window.scrollTo({top:0, behavior:'smooth'}); });


searchInput.addEventListener('input', render);
fMateria.addEventListener('change', render);
fPrioridad.addEventListener('change', render);
fEstado.addEventListener('change', render);
sortSelect.addEventListener('change', render);

function init(){
  load();
  render();
}
init();
