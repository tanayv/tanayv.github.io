import React, {Component} from 'react';
import Nav from './../components/Nav';
import Footer from './../components/Footer';

class Blog extends Component {
    render = () => (
        <div className="content">
            <Nav/>
            <Footer/>
        </div>
    )
    
}

export default Blog;