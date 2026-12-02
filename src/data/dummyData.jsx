import {serviceImages} from './partsServiceImages';

export const categoryData = [
  {
    id: '1',
    title: 'Two Wheeler',
    subtitle: 'Explore wide range of bikes and scooters',
     type: '2wheeler',
    image:
      'https://images.unsplash.com/photo-1558981806-ec527fa84c39?q=80&w=1200&auto=format&fit=crop',
  },

  {
    id: '2',
    title: 'Four Wheeler',
    subtitle: 'Find the best cars for every need',
     type: '4wheeler',
    image:
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?q=80&w=1200&auto=format&fit=crop',
  },

  {
    id: '3',
    title: 'Commercial Vehicle',
    subtitle: 'Trucks, buses, tractors and more',
    type: 'other',
    image:
      'https://images.unsplash.com/photo-1519003722824-194d4455a60c?q=80&w=1200&auto=format&fit=crop',
  },

  {
    id: '4',
    title: 'Two Wheeler Services',
    subtitle: 'Washing, servicing and care for bikes and scooters',
    type: 'services',
    image: serviceImages.s1,
  },

  {
    id: '5',
    title: 'Four Wheeler Services',
    subtitle: 'Washing, servicing and care for your car',
    type: 'services',
    image: serviceImages.s2,
  },

  {
    id: '6',
    title: 'Commercial Vehicle Services',
    subtitle: 'Servicing and care for commercial vehicles',
    type: 'services',
    image: serviceImages.s2,
  },

];
