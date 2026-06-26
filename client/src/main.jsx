import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { Camera, Check, Clipboard, Clock, Plus, Printer, Search, Sparkles, Upload } from 'lucide-react';
import './styles/app.css';

const proteins = ['all', 'chicken', 'beef', 'salmon', 'ground_beef'];
const methods = ['all', 'smoker', 'cast_iron', 'dutch_oven', 'grill', 'stovetop', 'pressure_cooker'];
const categories = ['all', 'main', 'side', 'sauce', 'rub'];
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function App() {
  return (
    <BrowserRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<RecipesPage />} />
          <Route path="/recipes/:id" element={<RecipeDetail />} />
          <Route path="/builder" element={<MealBuilder />} />
          <Route path="/planner" element={<Planner />} />
          <Route path="/add" element={<AddRecipe />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  );
}

function Shell({ children }) {
  return (
    <>
      <nav className="topbar">
        <Link to="/" className="brand">
          <span>Our Family Cookbook</span>
          <small>TRIED · TESTED · LOVED</small>
        </Link>
        <div className="navlinks">
          <NavLink to="/">Recipes</NavLink>
          <NavLink to="/builder">Meal Builder</NavLink>
          <NavLink to="/planner">Week Planner</NavLink>
          <NavLink to="/add">Add Recipe</NavLink>
        </div>
      </nav>
      <main>{children}</main>
    </>
  );
}

function RecipesPage() {
  const [recipes, setRecipes] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [protein, setProtein] = useState('all');
  const [method, setMethod] = useState('all');
  const [sort, setSort] = useState('newest');

  useEffect(() => {
    fetch('/api/recipes').then((r) => r.json()).then(setRecipes);
  }, []);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return recipes
      .filter((r) => category === 'all' || r.category === category)
      .filter((r) => protein === 'all' || r.protein === protein)
      .filter((r) => method === 'all' || r.cook_method === method)
      .filter((r) => !q || r.title.toLowerCase().includes(q) || (r.notes || '').toLowerCase().includes(q))
      .sort((a, b) => sort === 'az' ? a.title.localeCompare(b.title) : sort === 'time' ? timeValue(a.cook_time) - timeValue(b.cook_time) : b.id - a.id);
  }, [recipes, query, category, protein, method, sort]);

  const scopedRecipes = useMemo(() => {
    const q = query.toLowerCase();
    return recipes
      .filter((r) => category === 'all' || r.category === category)
      .filter((r) => !q || r.title.toLowerCase().includes(q) || (r.notes || '').toLowerCase().includes(q));
  }, [recipes, query, category]);

  const visibleProteins = useMemo(() => ['all', ...proteins.filter((p) => p !== 'all' && scopedRecipes.some((r) => r.protein === p))], [scopedRecipes]);
  const visibleMethods = useMemo(() => ['all', ...methods.filter((m) => m !== 'all' && scopedRecipes.some((r) => r.cook_method === m))], [scopedRecipes]);
  const counts = useMemo(() => Object.fromEntries(visibleProteins.map((p) => [p, p === 'all' ? scopedRecipes.length : scopedRecipes.filter((r) => r.protein === p).length])), [scopedRecipes, visibleProteins]);
  const methodCounts = useMemo(() => Object.fromEntries(visibleMethods.map((m) => [m, m === 'all' ? scopedRecipes.length : scopedRecipes.filter((r) => r.cook_method === m).length])), [scopedRecipes, visibleMethods]);
  const visibleCategories = useMemo(() => ['all', ...categories.filter((c) => c !== 'all' && recipes.some((r) => r.category === c))], [recipes]);
  const categoryCounts = useMemo(() => Object.fromEntries(visibleCategories.map((c) => [c, c === 'all' ? recipes.length : recipes.filter((r) => r.category === c).length])), [recipes, visibleCategories]);

  useEffect(() => {
    if (!visibleCategories.includes(category)) setCategory('all');
  }, [visibleCategories, category]);

  useEffect(() => {
    if (!visibleProteins.includes(protein)) setProtein('all');
  }, [visibleProteins, protein]);

  useEffect(() => {
    if (!visibleMethods.includes(method)) setMethod('all');
  }, [visibleMethods, method]);

  return (
    <section className="page">
      <div className="hero">
        <div className="searchbar">
          <Search size={20} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="What's for dinner?" />
        </div>
        <div className="desktop-filters">
          <ChipRow items={visibleCategories} active={category} onChange={setCategory} counts={categoryCounts} />
          {visibleProteins.length > 1 && <ChipRow items={visibleProteins} active={protein} onChange={setProtein} counts={counts} />}
          {visibleMethods.length > 1 && <ChipRow items={visibleMethods} active={method} onChange={setMethod} counts={methodCounts} />}
        </div>
        <div className="mobile-filters">
          <FilterSelect labelText="Category" value={category} onChange={setCategory} items={visibleCategories} counts={categoryCounts} />
          {visibleProteins.length > 1 && <FilterSelect labelText="Protein" value={protein} onChange={setProtein} items={visibleProteins} counts={counts} />}
          {visibleMethods.length > 1 && <FilterSelect labelText="Method" value={method} onChange={setMethod} items={visibleMethods} counts={methodCounts} />}
        </div>
      </div>
      <div className="section-head">
        <h1>Recipes</h1>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest</option>
          <option value="az">A-Z</option>
          <option value="time">Cook Time</option>
        </select>
      </div>
      <div className="recipe-grid">
        {filtered.map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} />)}
        <Link to="/add" className="add-card"><Plus /><span>Add Recipe</span></Link>
      </div>
    </section>
  );
}

function RecipeCard({ recipe }) {
  return (
    <article className="recipe-card">
      <Link to={`/recipes/${recipe.id}`} className="photo">
        {recipe.photo_path ? <img src={recipe.photo_path} alt="" /> : <Camera size={30} />}
      </Link>
      <div className="card-body">
        <div className="tag-row">
          <span className={`tag category-${recipe.category}`}>{label(recipe.category)}</span>
          {recipe.protein && <span className={`tag tag-${recipe.protein}`}>{label(recipe.protein)}</span>}
          {recipe.cook_method && <span className="tag method">{label(recipe.cook_method)}</span>}
        </div>
        <Link to={`/recipes/${recipe.id}`} className="card-title">{recipe.title}</Link>
        <p>{servesText(recipe)} {recipe.cook_time ? `· ${recipe.cook_time}` : ''}</p>
        <Link to="/builder" className="ghost-link">Build a Meal →</Link>
      </div>
    </article>
  );
}

function RecipeDetail() {
  const { id } = useParams();
  const [recipe, setRecipe] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [referenceRecipe, setReferenceRecipe] = useState(null);
  useEffect(() => { fetch(`/api/recipes/${id}`).then((r) => r.json()).then(setRecipe); }, [id]);
  async function uploadPhoto(file) {
    if (!file) return;
    setUploadingPhoto(true);
    const body = new FormData();
    body.append('photo', file);
    const res = await fetch(`/api/recipes/${id}/photo`, { method: 'POST', body });
    setRecipe(await res.json());
    setUploadingPhoto(false);
  }
  async function openReference(recipeId) {
    const res = await fetch(`/api/recipes/${recipeId}`);
    setReferenceRecipe(await res.json());
  }
  if (!recipe) return <section className="page"><p>Loading...</p></section>;
  const grouped = groupBy(recipe.ingredients, 'section');
  return (
    <section className="page detail">
      <div>
        <div className="detail-photo">{recipe.photo_path ? <img src={recipe.photo_path} alt="" /> : <Camera />}</div>
        <label className="photo-upload-button">
          <Upload size={16} />
          {uploadingPhoto ? 'Uploading...' : recipe.photo_path ? 'Change Photo' : 'Add Photo'}
          <input type="file" accept="image/*,.heic" onChange={(e) => uploadPhoto(e.target.files[0])} />
        </label>
      </div>
      <article>
        <div className="tag-row">
          <span className={`tag category-${recipe.category}`}>{label(recipe.category)}</span>
          {recipe.protein && <span className={`tag tag-${recipe.protein}`}>{label(recipe.protein)}</span>}
          {recipe.cook_method && <span className="tag method">{label(recipe.cook_method)}</span>}
        </div>
        <h1>{recipe.title}</h1>
        <p className="muted">{servesText(recipe)} {recipe.cook_time ? `· ${recipe.cook_time}` : ''}</p>
        {recipe.notes && <p className="note">{recipe.notes}</p>}
        <h2>Ingredients</h2>
        {Object.entries(grouped).map(([section, items]) => (
          <div key={section}>
            {section !== 'main' && <h3>{section}</h3>}
            <ul className="ingredients">{items.map((i) => <li key={i.id}><IngredientLine ingredient={i} onReference={openReference} /></li>)}</ul>
          </div>
        ))}
        <h2>Steps</h2>
        <ol className="steps">{recipe.steps.map((s) => <li key={s.id}>{s.content}</li>)}</ol>
      </article>
      {referenceRecipe && <ReferenceModal recipe={referenceRecipe} onClose={() => setReferenceRecipe(null)} />}
    </section>
  );
}

function IngredientLine({ ingredient, onReference }) {
  const amount = [ingredient.amount, ingredient.unit].filter(Boolean).join(' ');
  return (
    <>
      {amount && `${amount} `}
      {ingredient.linked_recipe_id ? <button className="ingredient-link" onClick={() => onReference(ingredient.linked_recipe_id)}>{ingredient.name}</button> : ingredient.name}
    </>
  );
}

function ReferenceModal({ recipe, onClose }) {
  const grouped = groupBy(recipe.ingredients || [], 'section');
  return (
    <div className="modal-backdrop">
      <div className="modal reference-modal">
        <div className="reference-head">
          <div>
            <span className={`tag category-${recipe.category}`}>{label(recipe.category)}</span>
            <h2>{recipe.title}</h2>
          </div>
          <button className="icon-button" onClick={onClose}>×</button>
        </div>
        {recipe.notes && <p className="note">{recipe.notes}</p>}
        <h3>Ingredients</h3>
        {Object.entries(grouped).map(([section, items]) => (
          <div key={section}>
            {section !== 'main' && <h4>{section}</h4>}
            <ul className="ingredients">{items.map((i) => <li key={i.id}>{[i.amount, i.unit, i.name].filter(Boolean).join(' ')}</li>)}</ul>
          </div>
        ))}
        <h3>Steps</h3>
        <ol className="steps">{recipe.steps?.map((s) => <li key={s.id}>{s.content}</li>)}</ol>
      </div>
    </div>
  );
}

function MealBuilder() {
  const [recipes, setRecipes] = useState([]);
  const [protein, setProtein] = useState('');
  const [main, setMain] = useState(null);
  const [sides, setSides] = useState([]);
  const [list, setList] = useState(null);
  const [dayPickerOpen, setDayPickerOpen] = useState(false);
  const [savedDay, setSavedDay] = useState('');

  useEffect(() => { fetch('/api/recipes').then((r) => r.json()).then(setRecipes); }, []);
  const mains = recipes.filter((r) => r.category === 'main' && (!protein || r.protein === protein));
  const sideRecipes = recipes.filter((r) => r.category === 'side');

  async function generateList() {
    const res = await fetch('/api/shopping-list', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipe_ids: [main, ...sides] }) });
    setList(await res.json());
  }

  async function addToPlanner(dayIndex) {
    const weekStart = mondayISO(new Date());
    const rows = await fetch(`/api/planner/${weekStart}`).then((r) => r.json());
    const next = Object.fromEntries(rows.map((row) => [row.day_of_week, row.meal_data]));
    next[dayIndex] = { main_id: main, side_ids: sides, note: '' };
    await fetch(`/api/planner/${weekStart}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meals: Object.entries(next).map(([day, meal_data]) => ({ day_of_week: Number(day), meal_data })) })
    });
    setSavedDay(days[dayIndex]);
    setDayPickerOpen(false);
  }

  return (
    <section className="page builder">
      <h1>Meal Builder</h1>
      <BuilderStep number="1" title="Choose Protein">
        <div className="option-grid">{proteins.filter((p) => p !== 'all').map((p) => <button key={p} className={`protein-tile tag-${p} ${protein === p ? 'selected' : ''}`} onClick={() => { setProtein(protein === p ? '' : p); setMain(null); }}>{label(p)}</button>)}</div>
      </BuilderStep>
      <BuilderStep number="2" title="Choose Your Main" locked={!protein}>
        <div className="cards-compact">{mains.map((r) => <button key={r.id} className={main === r.id ? 'selected-card' : ''} onClick={() => setMain(r.id)}><strong>{r.title}</strong><span>{label(r.cook_method)} · {servesText(r)}</span></button>)}</div>
      </BuilderStep>
      <BuilderStep number="3" title="Add Sides" locked={!main}>
        <div className="pill-wrap">{sideRecipes.map((r) => <button key={r.id} className={sides.includes(r.id) ? 'chip active' : 'chip'} onClick={() => setSides(toggle(sides, r.id))}>{r.title}</button>)}</div>
      </BuilderStep>
      {main && <div className="action-bar"><span>{recipes.find((r) => r.id === main)?.title} · {sides.length} sides{savedDay ? ` · Added to ${savedDay}` : ''}</span><div className="action-buttons"><button onClick={generateList}>Generate Shopping List</button><button className="secondary-dark" onClick={() => setDayPickerOpen(true)}>Add to Week Plan</button></div></div>}
      {dayPickerOpen && <DayPickerModal onClose={() => setDayPickerOpen(false)} onPick={addToPlanner} />}
      {list && <ShoppingList sections={list} />}
    </section>
  );
}

function DayPickerModal({ onClose, onPick }) {
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>Add to Week Plan</h2>
        <div className="day-picker">{days.map((day, index) => <button key={day} onClick={() => onPick(index)}>{day}</button>)}</div>
        <button className="ghost-button" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

function AddRecipe() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('text');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState(null);
  const [parsed, setParsed] = useState(null);
  const [busy, setBusy] = useState(false);

  async function parse() {
    setBusy(true);
    try {
      let res;
      if (tab === 'photo') {
        const body = new FormData();
        body.append('photo', photo);
        body.append('notes', notes);
        res = await fetch('/api/ai/parse-photo', { method: 'POST', body });
      } else {
        res = await fetch(`/api/ai/${tab === 'url' ? 'parse-url' : 'parse-text'}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(tab === 'url' ? { url, notes } : { text, notes })
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setParsed(data);
    } catch (error) {
      alert(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const res = await fetch('/api/recipes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed) });
    const recipe = await res.json();
    navigate(`/recipes/${recipe.id}`);
  }

  return (
    <section className="page add-page">
      <h1>Add Recipe</h1>
      {!parsed ? (
        <div className="panel">
          <div className="tabs">{['text', 'photo', 'url'].map((t) => <button className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>{label(t)}</button>)}</div>
          {tab === 'text' && <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your recipe here - spelling and grammar will be cleaned up automatically" />}
          {tab === 'photo' && <label className="dropzone"><Upload /><input type="file" accept="image/*,.heic" onChange={(e) => setPhoto(e.target.files[0])} />{photo ? photo.name : 'Drop or choose a recipe photo'}</label>}
          {tab === 'url' && <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.billyparisi.com/recipe-name" />}
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes for the AI (e.g., scale to 6 servings, swap pork for chicken)" />
          <button onClick={parse} disabled={busy}>{busy ? 'Parsing...' : <><Sparkles size={17} /> Parse with AI</>}</button>
        </div>
      ) : <RecipeReview parsed={parsed} setParsed={setParsed} save={save} />}
    </section>
  );
}

function RecipeReview({ parsed, setParsed, save }) {
  const update = (key, value) => setParsed({ ...parsed, [key]: value });
  return (
    <div className="review-grid">
      <div className="panel">
        <h2>{parsed.title}</h2>
        <p className="muted">{parsed.serves} · {parsed.cook_time}</p>
        <h3>Ingredients</h3>
        <ul>{parsed.ingredients?.map((i, idx) => <li key={idx}>{[i.amount, i.unit, i.name].filter(Boolean).join(' ')}</li>)}</ul>
        <h3>Steps</h3>
        <ol>{parsed.steps?.map((s, idx) => <li key={idx}>{s.content}</li>)}</ol>
      </div>
      <div className="panel form-stack">
        <input value={parsed.title || ''} onChange={(e) => update('title', e.target.value)} />
        <select value={parsed.category || 'main'} onChange={(e) => update('category', e.target.value)}><option value="main">Main</option><option value="side">Side</option><option value="sauce">Sauce</option><option value="rub">Rub</option></select>
        <select value={parsed.protein || ''} onChange={(e) => update('protein', e.target.value || null)}><option value="">No Protein</option>{proteins.filter((p) => p !== 'all').map((p) => <option value={p}>{label(p)}</option>)}<option value="other">Other</option></select>
        <select value={parsed.cook_method || ''} onChange={(e) => update('cook_method', e.target.value || null)}><option value="">No Method</option>{methods.filter((m) => m !== 'all').map((m) => <option value={m}>{label(m)}</option>)}</select>
        <input value={parsed.serves || ''} onChange={(e) => update('serves', e.target.value)} placeholder="Serves" />
        <input value={parsed.cook_time || ''} onChange={(e) => update('cook_time', e.target.value)} placeholder="Cook time" />
        <textarea value={parsed.notes || ''} onChange={(e) => update('notes', e.target.value)} placeholder="Notes" />
        <h3>Corrections</h3>
        <ul className="corrections">{parsed.corrections?.map((c, idx) => <li key={idx}>{c.flag ? '!' : '✓'} {c.original} → {c.corrected}</li>)}</ul>
        <button onClick={save}>Save to Cookbook</button>
      </div>
    </div>
  );
}

function Planner() {
  const [recipes, setRecipes] = useState([]);
  const [plan, setPlan] = useState({});
  const [list, setList] = useState(null);
  const weekStart = mondayISO(new Date());
  useEffect(() => { fetch('/api/recipes').then((r) => r.json()).then(setRecipes); }, []);
  useEffect(() => { fetch(`/api/planner/${weekStart}`).then((r) => r.json()).then((rows) => setPlan(Object.fromEntries(rows.map((r) => [r.day_of_week, r.meal_data])))); }, [weekStart]);
  async function save(next) {
    setPlan(next);
    await fetch(`/api/planner/${weekStart}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meals: Object.entries(next).map(([day, meal_data]) => ({ day_of_week: Number(day), meal_data })) }) });
  }
  async function weekList() {
    const res = await fetch('/api/planner/shopping-list', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ week_start: weekStart }) });
    setList(await res.json());
  }
  return (
    <section className="page">
      <div className="section-head">
        <h1>Week Planner</h1>
        <Link className="button-link" to="/builder">Build a Meal</Link>
      </div>
      <div className="planner-grid">{days.map((day, index) => <DaySlot key={day} day={day} meal={plan[index]} recipes={recipes} onChange={(meal) => save({ ...plan, [index]: meal })} />)}</div>
      <button onClick={weekList}>Generate Week's Shopping List</button>
      {list && <ShoppingList sections={list} />}
    </section>
  );
}

function DaySlot({ day, meal, recipes, onChange }) {
  const main = recipes.find((r) => r.id === Number(meal?.main_id));
  const selectedSides = (meal?.side_ids || []).map((id) => recipes.find((r) => r.id === Number(id))).filter(Boolean);
  const sideRecipes = recipes.filter((r) => r.category === 'side');
  return (
    <div className="day-slot">
      <strong>{day}</strong>
      <select value={meal?.main_id || ''} onChange={(e) => onChange({ main_id: Number(e.target.value), side_ids: [] })}>
        <option value="">Pick dinner</option>
        {recipes.filter((r) => r.category === 'main').map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
      </select>
      {main && <p>{main.title}</p>}
      {main && <div className="side-picker">
        {sideRecipes.map((side) => <button key={side.id} className={(meal?.side_ids || []).includes(side.id) ? 'mini-chip active' : 'mini-chip'} onClick={() => onChange({ ...meal, side_ids: toggle(meal?.side_ids || [], side.id) })}>{side.title}</button>)}
      </div>}
      {selectedSides.length > 0 && <small>{selectedSides.map((side) => side.title).join(', ')}</small>}
    </div>
  );
}

function ShoppingList({ sections }) {
  return <div className="shopping panel"><h2>Shopping List</h2><div className="tool-row"><button onClick={() => print()}><Printer size={16} /> Print</button><button onClick={() => navigator.clipboard.writeText(sections.flatMap((s) => s.items.map((i) => `${i.amounts.join(', ')} ${i.name}`)).join('\n'))}><Clipboard size={16} /> Copy</button></div>{sections.map((s) => <div key={s.type}><h3>{s.label}</h3>{s.items.map((i) => <label key={`${s.type}-${i.name}`} className="checkline"><input type="checkbox" /> <span>{i.amounts.join(', ')} {i.name}</span></label>)}</div>)}</div>;
}

function BuilderStep({ number, title, locked, children }) {
  return <section className={locked ? 'builder-step locked' : 'builder-step'}><h2><span>{number}</span>{title}</h2>{locked ? <p className="muted">Choose the previous step first.</p> : children}</section>;
}

function ChipRow({ items, active, onChange, counts }) {
  return <div className="pill-wrap">{items.map((item) => <button key={item} className={active === item ? 'chip active' : 'chip'} onClick={() => onChange(item)}>{label(item)}{counts ? ` (${counts[item]})` : ''}</button>)}</div>;
}

function FilterSelect({ labelText, value, onChange, items, counts }) {
  return (
    <label className="filter-select">
      <span>{labelText}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {items.map((item) => <option key={item} value={item}>{label(item)}{counts ? ` (${counts[item]})` : ''}</option>)}
      </select>
    </label>
  );
}

function label(value) {
  return String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
}
function servesText(recipe) {
  if (!recipe.serves_min) return 'Serves scales';
  return recipe.serves_min === recipe.serves_max ? `Serves ${recipe.serves_min}` : `Serves ${recipe.serves_min}-${recipe.serves_max}`;
}
function groupBy(items, key) {
  return items.reduce((acc, item) => {
    const group = item[key] || 'main';
    acc[group] = acc[group] || [];
    acc[group].push(item);
    return acc;
  }, {});
}
function toggle(items, item) {
  return items.includes(item) ? items.filter((x) => x !== item) : [...items, item];
}
function timeValue(value) {
  return Number(String(value || '').match(/\d+/)?.[0] || 9999);
}
function mondayISO(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

createRoot(document.getElementById('root')).render(<App />);
