import React, { Component } from 'react';
import Nav from './../components/Nav';
import Bio from './../components/Bio';
import CardGrid from './../components/CardGrid';
import Footer from './../components/Footer';

class Home extends Component {
    render() {
      return (
        <div className="content">
          <Nav/>
          <Bio/>
          <CardGrid/>
          <Footer/>
        </div>
      );
    }
  }
  
  export default Home;