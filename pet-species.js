const petBreeds={
  'Chó':['Poodle','Pomeranian','Corgi','Golden Retriever','Labrador Retriever','Husky','Alaska','Chihuahua','Pug','Shiba Inu','Samoyed','Bull Pháp','Beagle','Maltese','Khác'],
  'Mèo':['Mèo ta','Mèo Anh lông ngắn','Mèo Anh lông dài','Mèo Ba Tư','Mèo Scottish Fold','Mèo Munchkin','Mèo Bengal','Mèo Ragdoll','Mèo Sphynx','Mèo Xiêm','Maine Coon','Khác']
};
function enhancePetSpecies(){
  const fields=$('#modalFields');if(!fields)return;
  const breed=fields.querySelector('input[name="petBreed"],select[name="breed"]');
  if(!breed||breed.dataset.speciesReady)return;
  breed.dataset.speciesReady='true';
  const wrapper=breed.closest('.field');
  wrapper.insertAdjacentHTML('beforebegin','<div class="field"><label>Loại thú cưng</label><select name="species" data-pet-species><option value="Chó">Chó</option><option value="Mèo">Mèo</option></select></div>');
  const select=document.createElement('select');select.name=breed.name;select.required=breed.name==='breed';select.dataset.speciesReady='true';
  breed.replaceWith(select);
  const species=fields.querySelector('[data-pet-species]');
  const fill=()=>{select.innerHTML=`<option value="" disabled selected>Chọn giống ${species.value.toLowerCase()}</option>${petBreeds[species.value].map(item=>`<option value="${item}">${item}</option>`).join('')}`};
  species.onchange=fill;fill();
}
new MutationObserver(enhancePetSpecies).observe($('#modalFields'),{childList:true,subtree:true});
