// Edit this local file to add your own trusted JavaScript indicators.
// Each calculate() receives only candles already revealed on the replay chart.
// Return {plots: [{title, values: [{time, value}], color, width, style}],
//         levels: [{price, title, color, width, style}],
//         zones: [{from, to, high, low, title, color, opacity}]}.
// Times are Unix seconds. Styles are 0 solid, 1 dotted, 2 dashed.
window.ReplayIndicators = [
  {
    id:'sma-example',
    name:'Simple moving average example',
    inputs:[
      {key:'period',label:'Period',type:'number',default:20,min:1,max:500},
      {key:'color',label:'Line color',type:'color',default:'#f4c66b'}
    ],
    calculate(bars, inputs) {
      const period=Math.max(1,Math.min(500,Math.floor(Number(inputs.period)||20)));
      const values=[];let sum=0;
      for(let i=0;i<bars.length;i++){
        sum+=bars[i].close;
        if(i>=period)sum-=bars[i-period].close;
        if(i>=period-1)values.push({time:bars[i].time,value:sum/period});
      }
      return {plots:[{title:'SMA '+period,values,color:inputs.color,width:2,style:0}]};
    }
  }
];
