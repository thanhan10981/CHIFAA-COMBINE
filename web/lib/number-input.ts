export const normalizeNumericInput=(value:string)=>{
 const text=value.trim().replace(/\s/g,'');
 if(text.includes(','))return text.replace(/\./g,'').replace(',','.');
 if(/^\d{1,3}(\.\d{3})+$/.test(text))return text.replace(/\./g,'');
 return text;
};
