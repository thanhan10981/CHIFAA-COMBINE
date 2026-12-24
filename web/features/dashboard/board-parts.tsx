import type {ReactNode} from 'react';
import {formatNumber} from '@/lib/format';
import {changePercent,type Level} from './board-model';
import './board.css';

/** Thành phần dùng chung của Tổng quan điều hành và Dashboard vận hành. */
export const seriesColors=['#2f85e6','#ec6c2a','#00b08e','#dc9a03','#e8669b'],otherColor='#8a8a8a',priorColor='#a9b8c7';
export const money=(value:number|null|undefined)=>value==null?'—':`${formatNumber(Math.round(value),0)} đ`;
export const plain=(value:number|null|undefined,digits=0)=>value==null?'—':formatNumber(value,digits);
export const percentText=(value:number|null|undefined,digits=1)=>value==null?'—':`${new Intl.NumberFormat('vi-VN',{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(value)}%`;
export const dayText=(date:string)=>date.slice(5).split('-').reverse().map(Number).join('/');
export const rangeText=(start:string,end:string)=>start===end?dayText(start):`${dayText(start)} đến ${dayText(end)}`;

/** Tăng giảm có mũi tên. good=-1 cho chỉ số mà tăng là xấu (chi phí, hàng hủy, giờ công). */
export function Delta({now,before,good=1}:{now:number|null;before:number|null;good?:1|-1}){
 const change=changePercent(now,before);
 if(change==null)return <span className="board-muted">Chưa đủ số để so</span>;
 const rounded=Math.sign(change)*Math.round(Math.abs(change)*10+1e-9)/10;
 return <span className={rounded===0?'board-muted':`board-delta ${rounded*good>0?'pos':'neg'}`}>{rounded>0?'▲ ':rounded<0?'▼ ':''}{percentText(Math.abs(rounded))}</span>;
}
export const LevelFlag=({level}:{level:Level})=><span className={`v16-flag board-flag ${level.tone}`}>{level.text}</span>;

export function Panel({title,note,aside,children}:{title:string;note?:string;aside?:ReactNode;children:ReactNode}){
 return <section className="v15-panel"><header className="v15-panelhead"><div><h3>{title}</h3>{note&&<p>{note}</p>}</div>{aside}</header><div className="v15-body">{children}</div></section>;
}

export type Column={label:string;left?:boolean};
export function DataTable({columns,rows,total,empty='Kỳ này chưa có số liệu.'}:{columns:Column[];rows:{key:string;cells:ReactNode[];strong?:boolean}[];total?:ReactNode[];empty?:string}){
 if(!rows.length)return <p className="board-muted">{empty}</p>;
 return <div className="v15-scroll"><table className="v15-comparetable board-table"><thead><tr>{columns.map(column=><th key={column.label} className={column.left?'':'num'}>{column.label}</th>)}</tr></thead>
  <tbody>{rows.map(row=><tr key={row.key} className={row.strong?'board-strong':''}>{row.cells.map((cell,index)=><td key={index} className={columns[index].left?'board-left':'num'}>{cell}</td>)}</tr>)}</tbody>
  {total&&<tfoot><tr>{total.map((cell,index)=><td key={index} className={columns[index].left?'board-left':'num'}>{cell}</td>)}</tr></tfoot>}</table></div>;
}

export const Legend=({items}:{items:[string,string][]})=><div className="board-legend">{items.map(([color,label])=><span key={label}><i style={{background:color}}/>{label}</span>)}</div>;

export function ColumnChart({groups,colors,names,format,label}:{groups:{label:string;values:(number|null)[]}[];colors:string[];names:string[];format:(value:number)=>string;label:string}){
 const width=560,height=190,max=Math.max(1e-9,...groups.flatMap(group=>group.values.map(value=>value??0))),slot=width/Math.max(1,groups.length),bar=Math.min(38,(slot-14)/colors.length);
 return <svg className="board-chart" viewBox={`0 0 ${width} ${height+26}`} role="img" aria-label={label}>
  {groups.map((group,index)=>{const left=index*slot+(slot-bar*colors.length)/2;return <g key={group.label}>
   {group.values.map((value,series)=>{if(value==null)return null;const tall=Math.max(2,value/max*(height-24)),x=left+series*bar;return <g key={names[series]}><rect x={x+1} y={height-tall} width={bar-2} height={tall} rx={3} fill={colors[series]}><title>{`${group.label}, ${names[series]}: ${format(value)}`}</title></rect><text x={x+bar/2} y={height-tall-6} textAnchor="middle">{format(value)}</text></g>;})}
   <text className="axis" x={index*slot+slot/2} y={height+18} textAnchor="middle">{group.label}</text></g>;})}
  <line x1={0} x2={width} y1={height} y2={height}/>
 </svg>;
}

export function ShareChart({items,format,label}:{items:{name:string;value:number}[];format:(value:number)=>string;label:string}){
 const sorted=[...items].filter(item=>item.value>0).sort((a,b)=>b.value-a.value),sum=sorted.reduce((all,item)=>all+item.value,0);
 if(sum===0)return <p className="board-muted">Kỳ này chưa có số liệu.</p>;
 const slices=sorted.slice(0,5),rest=sorted.slice(5).reduce((all,item)=>all+item.value,0);
 if(rest>0)slices.push({name:`${sorted.length-5} mục còn lại`,value:rest});
 const color=(index:number)=>index<5?seriesColors[index]:otherColor;
 const starts=slices.map((_,index)=>slices.slice(0,index).reduce((all,item)=>all+item.value,0)/sum*100);
 return <div className="board-share"><svg viewBox="0 0 120 120" role="img" aria-label={label}><g transform="rotate(-90 60 60)">{slices.map((slice,index)=>{const share=slice.value/sum*100;return <circle key={slice.name} cx={60} cy={60} r={44} pathLength={100} fill="none" stroke={color(index)} strokeWidth={22} strokeDasharray={`${Math.max(0,share-.8)} 100`} strokeDashoffset={-starts[index]}><title>{`${slice.name}: ${format(slice.value)}`}</title></circle>;})}</g></svg>
  <ul>{slices.map((slice,index)=><li key={slice.name}><i style={{background:color(index)}}/><span>{slice.name}</span><b>{percentText(slice.value/sum*100)}</b></li>)}</ul></div>;
}

export function RankBars({items,format}:{items:{name:string;value:number}[];format:(value:number)=>string}){
 const shown=items.filter(item=>item.value>0),max=Math.max(1,...shown.map(item=>item.value));
 if(!shown.length)return <p className="board-muted">Kỳ này chưa có số liệu.</p>;
 return <div className="board-rank">{shown.map(item=><div key={item.name}><span>{item.name}</span><span className="track"><i style={{width:`${Math.max(.5,item.value/max*100)}%`}}/></span><b>{format(item.value)}</b></div>)}</div>;
}

export const Pill=({tone,children}:{tone:'good'|'warn'|'bad'|'muted';children:ReactNode})=><span className={`ops-status-pill ${tone}`}>{children}</span>;
export function Slider({label,value,min,max,step=1,unit='%',change}:{label:string;value:number;min:number;max:number;step?:number;unit?:string;change:(value:number)=>void}){
 return <label className="strat-slider"><span>{label}<b>{value>0&&min<0?'+':''}{formatNumber(value,0)}{unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={event=>change(Number(event.target.value))}/></label>;
}
export function Amount({label,value,change,unit='đ'}:{label:string;value:number;change:(value:number)=>void;unit?:string}){
 return <label className="strat-amount"><span>{label}</span><span><input inputMode="numeric" value={formatNumber(value,0)} onChange={event=>change(Math.min(1e10,Number(event.target.value.replace(/\D/g,''))))}/>{unit}</span></label>;
}
