import React, { Component } from 'react';
import './bio.css'

class Bio extends Component {
    render() {
        return (
        <div className="bio">
            <h1>Tanay Vardhan</h1>
            <p>
            Hello, I'm a frontend engineer, studying at the <a href="https://illinois.edu">University of Illinois at Urbana-Champaign</a>. I'm passionate about building web applications to visualize data, automate tedious tasks for users, and solve problems across varied disciplines. While building applications, I like paying attention to user experience, and adopting a product-centric approach. This past summer, I interned with the Digital Solutions team at <a href="https://amadeus.com/en">Amadeus</a>. Currently, I'm working on <a href="https://www.turkbox.io">Turkbox</a>.
            </p>
        </div>
        )
    }
}

export default Bio;