// Positions use cell centres. Directions run clockwise from east in quarter-turns.
const tile=(kind,x,y,props={})=>({kind,x,y,...props});
const source=(x,y,color,dir=0)=>tile('emitter',x,y,{color,dir});
const target=(x,y,color)=>tile('receiver',x,y,{color});
const mirror=(x,y,turn=0)=>tile('mirror',x,y,{turn});
const block=(x,y)=>tile('block',x,y);
const slide=(x,y,axis,min,max,turn)=>tile('slider',x,y,{axis,min,max,turn});
const split=(x,y,turn=0)=>tile('splitter',x,y,{turn});
const wire=(x,y,endX,endY,dir)=>tile('wire',x,y,{endX,endY,dir});
// Red, green and blue occupy three independent bits in each light colour.
// Legacy custom levels stored the tint as a wheel and a starting position.
const glassTint = pane => pane.color ?? (pane.wheel==='secondary'?[3,6,5]:[1,2,4])[pane.turn||0];
const filter = (x,y,color) => tile('filter',x,y,{color});
const puzzles=[
 ['First reflection','Tap the mirror to turn it.','A mirror reflects a ray at the same angle to the normal as the incoming ray.',[source(1,4,1),mirror(8,4),target(8,1,1),block(4,2),block(11,5)]],
 ['Around the bend','Find a route around the block.','Light travels in straight lines through air. Mirrors let you route it around obstacles.',[source(5,7,4,3),mirror(5,4,1),block(8,4),target(11,4,4),mirror(2,4,0),mirror(2,1,1),mirror(11,1,0)]],
 ['Double duty','Turn the striped splitter.','A beam splitter transmits some light and reflects the rest.',[source(1,2,2),split(7,2,1),target(12,2,2),mirror(7,6,1),target(11,6,2)]],
 ['Colour collision','Bring both colours to the same receiver.','Red and green light together appear yellow. The outer ring shows the required colour.',[source(1,2,1),source(2,6,2),mirror(8,6),split(8,2),target(12,2,3),block(5,4)]],
 ['Spectrum shift','Turn the prism a quarter-turn at a time.','A prism separates wavelengths by refraction. This grid exaggerates dispersion into three colour lanes.',[source(1,4,7),tile('prism',7,4,{turn:1}),target(7,1,1),target(12,4,2),target(7,7,4)]],
 ['Switch tracks','Drag the mirrors along their rails.','Sliding a mirror moves the reflected ray without changing its angle. Tap to step, or use the arrow keys.',[source(1,6,4),slide(4,6,'x',3,9,1),slide(8,4,'y',1,5,1),target(12,2,4),block(10,6)]],
 ['Stained-glass detour','Route yellow light through the red pane.','The red pane absorbs green and passes the red already present in yellow light. A blue pane blocks yellow altogether.',[source(1,4,3),mirror(7,4),filter(7,2,1),filter(7,6,4),target(7,0,1)]],
 ['Light pipe','Route light into the wired port.','Optical fibres guide light around bends by total internal reflection. Follow the cable to its output.',[source(1,5,2),slide(4,5,'x',3,8,1),tile('wire',7,2,{endX:10,endY:6,dir:3,input:3}),target(10,1,2),block(8,4),block(9,4)]],
 ['Keep clear','Guide the beam to its receiver.','A charge detonates after half a second of steady light. A blast can clear a wooden block or break a wooden emitter or receiver. Here the charge is beside the green emitter.',[source(12,6,1,2),mirror(9,6,1),mirror(9,2,1),tile('bomb',12,2),source(12,1,2,2),target(1,1,2),target(1,2,1),block(8,5)]],
 ['Meltdown','Focus both sources on the ice.','Absorbed light transfers energy. Combine the red and blue beams to match the magenta ice.',[source(1,3,1),source(8,7,4,3),split(8,3),tile('ice',10,3,{color:5}),target(12,3,5)]],
 ['Photo finish','Power the sensor to open the shutter.','A photoelectric sensor converts incoming light into an electrical signal. Follow the dashed control cable.',[source(1,2,2),mirror(5,2,1),tile('sensor',5,6),source(7,5,4),tile('gate',9,5),target(12,5,4)]],
 ['Motor control','Use light to turn the motorised mirror.','The sensor switches a motor on. Electrical energy drives the mirror through a quarter-turn.',[source(1,2,1),mirror(5,2,1),tile('sensor',5,6),source(7,5,2),tile('motor',10,5),target(10,1,2)]],
 ['In the clear','Thread the moving shutter.','A moving opaque shutter interrupts a beam. Set the path, then wait for the opening.',[source(1,6,4),slide(3,6,'x',2,8,1),tile('shutter',7,4,{dir:1}),mirror(7,2),target(12,2,4),block(9,5)]],
 ['Night shift','Bring the workshop online.','Route the blue control beam to its sensor. Guide the filtered main beam through the fibre to the motorised mirror.',[source(0,6,4),slide(2,6,'x',1,5,1),tile('sensor',4,2),source(0,1,7),filter(3,1,2),tile('wire',7,1,{input:0,endX:8,endY:5,dir:0}),tile('motor',11,3),target(11,1,2),block(6,3),block(7,3),mirror(9,5),mirror(9,3)]]
];

// Introductions follow the order in which pupils encounter each idea.
const introductions = {
  'First reflection': [
    ['emitter', 'Emitter', 'Follow the light from this source. It travels in a straight line.'],
    ['mirror', 'Mirror', 'Tap this mirror to turn it. Watch how the reflected beam turns too.'],
    ['receiver', 'Receiver', 'Aim the beam here. Match the colour of the outer ring.']
  ],
  'Around the bend': [['block', 'Block', 'Light stops at a block. Use mirrors to find a path around it.']],
  'Double duty': [['splitter', 'Beam splitter', 'Some light goes straight through. Turn the splitter to steer the reflected beam.']],
  'Colour collision': [['receiver', 'Mixing light', 'This ring needs yellow light. Bring red and green light together here.']],
  'Spectrum shift': [['prism', 'Prism', 'White light contains many colours. Turn the prism to steer the three colour bands shown here.']],
  'Switch tracks': [['slider', 'Track mirror', 'Drag this mirror along its rail, or tap it to move one space. Its angle stays the same.']],
  'Stained-glass detour': [['filter', 'Stained glass', 'This fixed red pane passes red and absorbs other colours. Turn the mirror to send yellow light through the red pane.']],
  'Light pipe': [['wire', 'Optical fibre', 'Aim light into this port. The fibre guides it around bends to the other end.']],
  'Keep clear': [['bomb', 'Light-sensitive charge', 'Steady light for half a second ignites a charge. Nearby charges and wooden pieces are affected by its blast.']],
  'Meltdown': [['ice', 'Ice barrier', 'Bring both beams to the ice and hold them there. The energy it absorbs will melt it.']],
  'Photo finish': [
    ['sensor', 'Light sensor', 'Shine light here to send an electrical signal along the dashed cable.'],
    ['gate', 'Powered shutter', 'The signal opens this shutter. Keep the sensor lit to let light through.']
  ],
  'Motor control': [['motor', 'Motorised mirror', 'Light the connected sensor. Its signal makes the motor turn this mirror a quarter-turn.']],
  'In the clear': [['shutter', 'Moving shutter', 'This shutter opens and closes on its own. Line up the beam so it passes through when the gap opens.']]
};
