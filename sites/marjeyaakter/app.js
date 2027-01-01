import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore, collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { getStorage, ref, uploadBytes } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";
import { firebaseConfig } from "./firebase.js";

const $ = (id) => document.getElementById(id);
const canvas = $("editorCanvas");
const ctx = canvas.getContext("2d", { alpha: true });
const emptyState = $("emptyState");
const fileInput = $("fileInput");
const toastEl = $("toast");

let sourceImage = null;
let imageName = "untitled";
let zoom = 1;
let rotation = 0;
let flipX = 1, flipY = 1;
let filter = "none";
let adjustments = { brightness:100, contrast:100, saturation:100, blur:0 };
let textLayers = [];
let history = [];
let historyIndex = -1;
let firebaseReady = false, auth = null, db = null, storage = null, currentUser = null;

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}
function snapshot() {
  return JSON.stringify({rotation,flipX,flipY,filter,adjustments,textLayers});
}
function pushHistory() {
  const state = snapshot();
  if (history[historyIndex] === state) return;
  history = history.slice(0, historyIndex + 1);
  history.push(state);
  if (history.length > 40) history.shift();
  historyIndex = history.length - 1;
  updateHistoryButtons();
}
function restoreState(state) {
  const s = JSON.parse(state);
  rotation=s.rotation; flipX=s.flipX; flipY=s.flipY; filter=s.filter;
  adjustments=s.adjustments; textLayers=s.textLayers;
  syncControls(); render();
}
function updateHistoryButtons() {
  $("undoBtn").disabled = historyIndex <= 0;
  $("redoBtn").disabled = historyIndex >= history.length - 1;
  $("undoBtn").style.opacity = $("undoBtn").disabled ? .4 : 1;
  $("redoBtn").style.opacity = $("redoBtn").disabled ? .4 : 1;
}
function syncControls() {
  for (const key of Object.keys(adjustments)) {
    $(key).value = adjustments[key];
    $(key+"Out").textContent = key === "blur" ? adjustments[key]+"px" : adjustments[key]+"%";
  }
}
function filterCSS() {
  const f = filter === "grayscale" ? "grayscale(1)" :
    filter === "sepia" ? "sepia(.85)" :
    filter === "warm" ? "saturate(1.35) sepia(.22)" : "";
  return `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%) blur(${adjustments.blur}px) ${f}`;
}
function render() {
  if (!sourceImage) return;
  const w = sourceImage.naturalWidth, h = sourceImage.naturalHeight;
  const sideways = Math.abs(rotation % 180) === 90;
  canvas.width = sideways ? h : w;
  canvas.height = sideways ? w : h;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.translate(canvas.width/2, canvas.height/2);
  ctx.rotate(rotation * Math.PI / 180);
  ctx.scale(flipX, flipY);
  ctx.filter = filterCSS();
  ctx.drawImage(sourceImage, -w/2, -h/2, w, h);
  ctx.restore();
  ctx.filter = "none";
  textLayers.forEach(layer => {
    ctx.save();
    ctx.fillStyle = layer.color;
    ctx.font = `700 ${layer.size}px Inter, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,.65)";
    ctx.shadowBlur = Math.max(2, layer.size/12);
    ctx.fillText(layer.text, canvas.width/2 + layer.x, canvas.height/2 + layer.y, canvas.width*.85);
    ctx.restore();
  });
  canvas.style.display = "block";
  emptyState.style.display = "none";
  canvas.style.width = `${Math.min(100, zoom*100)}%`;
  canvas.style.height = "auto";
  $("imageInfo").textContent = `${imageName} · ${canvas.width} × ${canvas.height}px`;
  $("zoomValue").textContent = Math.round(zoom*100)+"%";
}
function loadImage(file) {
  if (!file) return;
  if (!["image/jpeg","image/png","image/webp"].includes(file.type)) {
    toast("Please choose a JPG, PNG or WEBP image."); return;
  }
  if (file.size > 20 * 1024 * 1024) {
    toast("Image is larger than 20 MB. Please choose a smaller file."); return;
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    sourceImage = img;
    imageName = file.name.replace(/\.[^.]+$/, "") || "untitled";
    rotation=0; flipX=1; flipY=1; filter="none";
    adjustments={brightness:100,contrast:100,saturation:100,blur:0};
    textLayers=[]; zoom=1; history=[]; historyIndex=-1;
    syncControls(); render(); pushHistory();
    URL.revokeObjectURL(url);
    toast("Image loaded. Start editing!");
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast("Could not open this image."); };
  img.src = url;
}
fileInput.addEventListener("change", e => loadImage(e.target.files[0]));
document.querySelectorAll(".tool").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".tool").forEach(x=>x.classList.remove("active"));
  document.querySelectorAll(".panel").forEach(x=>x.classList.remove("active"));
  btn.classList.add("active");
  $("panel-"+btn.dataset.panel).classList.add("active");
  $("panelTitle").textContent = btn.textContent.trim();
}));
for (const key of Object.keys(adjustments)) {
  $(key).addEventListener("input", e => {
    adjustments[key]=Number(e.target.value);
    $(key+"Out").textContent = key==="blur" ? adjustments[key]+"px" : adjustments[key]+"%";
    render();
  });
  $(key).addEventListener("change", pushHistory);
}
$("resetAdjustBtn").addEventListener("click",()=>{
  adjustments={brightness:100,contrast:100,saturation:100,blur:0};syncControls();render();pushHistory();
});
document.querySelectorAll("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{
  filter=btn.dataset.filter;render();pushHistory();
}));
$("rotateLeft").addEventListener("click",()=>{rotation=(rotation+270)%360;render();pushHistory();});
$("rotateRight").addEventListener("click",()=>{rotation=(rotation+90)%360;render();pushHistory();});
$("flipH").addEventListener("click",()=>{flipX*=-1;render();pushHistory();});
$("flipV").addEventListener("click",()=>{flipY*=-1;render();pushHistory();});
$("addTextBtn").addEventListener("click",()=>{
  if(!sourceImage){toast("Upload an image first.");return;}
  const value=$("textInput").value.trim();
  if(!value){toast("Enter some text first.");return;}
  textLayers.push({text:value,color:$("textColor").value,size:Number($("textSize").value),x:0,y:0});
  render();pushHistory();toast("Text added to your image.");
});
$("fitBtn").addEventListener("click",()=>{zoom=1;render();});
$("zoomIn").addEventListener("click",()=>{zoom=Math.min(1.5,zoom+.1);render();});
$("zoomOut").addEventListener("click",()=>{zoom=Math.max(.3,zoom-.1);render();});
$("resetBtn").addEventListener("click",()=>{
  if(!sourceImage)return;
  rotation=0;flipX=1;flipY=1;filter="none";
  adjustments={brightness:100,contrast:100,saturation:100,blur:0};textLayers=[];
  syncControls();render();pushHistory();toast("Edits reset.");
});
$("undoBtn").addEventListener("click",()=>{if(historyIndex>0){historyIndex--;restoreState(history[historyIndex]);updateHistoryButtons();}});
$("redoBtn").addEventListener("click",()=>{if(historyIndex<history.length-1){historyIndex++;restoreState(history[historyIndex]);updateHistoryButtons();}});
function exportBlob(type="image/png", quality=.92) {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("Export failed")),type,quality));
}
$("exportBtn").addEventListener("click",async()=>{
  if(!sourceImage){toast("Upload an image first.");return;}
  try{
    const blob=await exportBlob("image/png");
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download=`${imageName}-one-editor.png`;a.click();
    URL.revokeObjectURL(url);toast("Image exported as PNG.");
  }catch(e){toast(e.message);}
});

// Firebase is optional until the owner configures firebase.js.
try {
  const configured = firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith("YOUR_");
  if (configured) {
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app); db = getFirestore(app); storage = getStorage(app);
    firebaseReady = true;
    onAuthStateChanged(auth,user=>{
      currentUser=user;
      $("authStatus").textContent=user ? (user.email || "Signed in") : "Guest mode";
      $("signInBtn").textContent=user ? "Sign out" : "Sign in";
    });
  } else {
    $("authStatus").textContent="Firebase not configured";
  }
} catch(err) {
  console.error("Firebase initialization:",err);
  $("authStatus").textContent="Firebase setup needed";
}
$("signInBtn").addEventListener("click",async()=>{
  if(!firebaseReady){toast("Add your Firebase config in firebase.js first.");return;}
  if(currentUser){await signOut(auth);toast("Signed out.");}
  else $("authDialog").showModal();
});
$("registerBtn").addEventListener("click",async()=>{
  try{
    await createUserWithEmailAndPassword(auth,$("emailInput").value.trim(),$("passwordInput").value);
    $("authDialog").close();toast("Account created.");
  }catch(e){toast(firebaseError(e));}
});
$("loginBtn").addEventListener("click",async()=>{
  try{
    await signInWithEmailAndPassword(auth,$("emailInput").value.trim(),$("passwordInput").value);
    $("authDialog").close();toast("Signed in successfully.");
  }catch(e){toast(firebaseError(e));}
});
function firebaseError(e){
  const messages={
    "auth/invalid-email":"Enter a valid email address.",
    "auth/weak-password":"Use a password with at least 6 characters.",
    "auth/email-already-in-use":"This email already has an account.",
    "auth/invalid-credential":"Email or password is incorrect.",
    "auth/too-many-requests":"Too many attempts. Try again later."
  };
  return messages[e.code] || e.message || "Something went wrong.";
}
$("saveCloudBtn").addEventListener("click",async()=>{
  if(!sourceImage){toast("Upload an image before saving.");return;}
  if(!firebaseReady){toast("Configure Firebase before cloud saving.");return;}
  if(!currentUser){$("authDialog").showModal();toast("Sign in to save your project.");return;}
  const btn=$("saveCloudBtn");btn.disabled=true;btn.textContent="Saving...";
  try{
    const blob=await exportBlob("image/png");
    const id=crypto.randomUUID();
    const path=`users/${currentUser.uid}/projects/${id}.png`;
    const fileRef=ref(storage,path);
    await uploadBytes(fileRef,blob,{contentType:"image/png"});
    await addDoc(collection(db,"users",currentUser.uid,"projects"),{
      name:imageName,storagePath:path,mimeType:"image/png",size:blob.size,
      width:canvas.width,height:canvas.height,createdAt:serverTimestamp()
    });
    toast("Saved privately to your Firebase account.");
  }catch(e){
    console.error(e);toast("Cloud save failed: "+(e.message||"Check Firebase setup and rules."));
  }finally{btn.disabled=false;btn.textContent="Save to cloud";}
});
